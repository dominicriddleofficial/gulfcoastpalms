import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChatWidget from "@/components/ChatWidget";
import { submitLead } from "@/lib/submit-lead";
import { chatBody, streamChat, type ChatMessage } from "@/lib/publicChat";
import { validatePublicChat } from "../../supabase/functions/_shared/chat-input";

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/submit-lead", () => ({ submitLead: vi.fn().mockResolvedValue({}) }));

const user = (content: string): ChatMessage => ({ role: "user", content });
const answer = (content: string): ChatMessage => ({ role: "assistant", content });
const delta = (content: string) => 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] });
const encode = (s: string) => new TextEncoder().encode(s);
const stream = (...chunks: Uint8Array[]) => new ReadableStream<Uint8Array>({
  start(controller) {
    chunks.forEach(bytes => controller.enqueue(bytes));
    controller.close();
  },
});

describe("public chat", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  });

  it("keeps every normal turn and sends the current question exactly once", () => {
    const prior = [user("Palm removal?"), answer("What city?")];
    expect(JSON.parse(chatBody(prior, user("Navarre")))).toEqual({ messages: [...prior, user("Navarre")] });
  });

  it("keeps the most recent complete turns within count, character and byte limits", () => {
    const history = Array.from({ length: 25 }, (_, i) => [user(String(i)), answer("ok")]).flat();
    const current = user("A".repeat(2000));
    expect(JSON.parse(chatBody(history, current)).messages).toEqual([...history.slice(-18), current]);
    expect(history).toHaveLength(50);
    for (const text of ["B".repeat(2000), "\u0000".repeat(2000)]) {
      const body = chatBody(Array(5).fill([user(text), answer(text)]).flat(), current);
      const messages = JSON.parse(body).messages;
      expect(encode(body).length).toBeLessThanOrEqual(32 * 1024);
      expect(validatePublicChat(messages)).toEqual(messages);
      expect(messages.at(-1)).toEqual(current);
      expect(messages[0].role).toBe("user");
    }
    expect(() => chatBody([], user("x".repeat(2001)))).toThrow();
  });

  it("handles split UTF-8, malformed events, CRLF and a final line without a newline", async () => {
    const body = encode(delta("🌴") + "\r\ndata: broken\n" + delta("!"));
    const split = body.indexOf(0xf0) + 1;
    const update = vi.fn();
    await streamChat(stream(body.slice(0, split), body.slice(split)), update);
    expect(update.mock.calls).toEqual([["🌴"], ["🌴!"]]);
  });

  it("publishes once per chunk and stops on DONE", async () => {
    const update = vi.fn();
    await streamChat(stream(encode([delta("a"), delta("b"), "data: [DONE]", delta("c"), ""].join("\n"))), update);
    expect(update.mock.calls).toEqual([["ab"]]);
  });

  it("does not send twice, cancel on minimize or interrupt lead collection when leaving", () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal("scrollY", 100);
    const send = vi.fn((_url: string, _init: RequestInit) => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", send);
    const { unmount } = render(<ChatWidget />);
    fireEvent.click(screen.getByLabelText("Open chat assistant"));
    const input = screen.getByRole("textbox");
    const form = input.closest("form")!;
    fireEvent.change(input, { target: { value: "A".repeat(2001) } });
    fireEvent.submit(form);
    expect(send).not.toHaveBeenCalled();
    expect(input).toHaveValue("A".repeat(2001));
    fireEvent.change(input, { target: { value: "Call 850-555-0100" } });
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(send).toHaveBeenCalledTimes(1);
    expect(submitLead).toHaveBeenCalledTimes(1);
    expect(submitLead).toHaveBeenCalledWith(expect.objectContaining({ phone: "850-555-0100", source: "ai_chat" }));
    const signal = send.mock.calls[0][1].signal;
    fireEvent.click(screen.getByLabelText("Close chat"));
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });
});
