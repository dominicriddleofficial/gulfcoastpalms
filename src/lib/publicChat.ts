import { validatePublicChat, type PublicChatMessage } from "../../supabase/functions/_shared/chat-input";

export type ChatMessage = PublicChatMessage;
export const MAX_CHAT_INPUT = 2000;

// Keep the transcript on screen. Only drop old turns from the request when
// needed to pass the same validation as the edge function and its byte limit.
export function chatBody(history: ChatMessage[], current: ChatMessage): string {
  const encoder = new TextEncoder();
  for (let start = Math.max(0, history.length - 19); start <= history.length; start++) {
    if (history[start]?.role === "assistant") continue;
    const messages = [...history.slice(start), current];
    if (!validatePublicChat(messages)) continue;
    const body = JSON.stringify({ messages });
    if (encoder.encode(body).length <= 32 * 1024) return body;
  }
  throw new Error("Invalid chat message");
}

// The gateway sends one JSON delta per data line. Transport chunks can
// contain many deltas, or split a single UTF-8 character across reads.
export async function streamChat(body: ReadableStream<Uint8Array>, update: (reply: string) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let reply = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      const lines = (pending + decoder.decode(value, { stream: !done })).split("\n");
      pending = done ? "" : lines.pop()!;
      let chunk = "";
      let finished = false;
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") {
          finished = true;
          break;
        }
        try {
          const delta = JSON.parse(data).choices?.[0]?.delta?.content;
          if (typeof delta === "string") chunk += delta;
        } catch {
          // A malformed event must not block later, complete lines.
        }
      }
      if (chunk) {
        reply += chunk;
        update(reply);
      }
      if (finished && !done) void reader.cancel().catch(() => {});
      if (finished || done) break;
    }
    if (!reply.trim()) throw new Error("Empty chat response");
  } finally {
    reader.releaseLock();
  }
}
