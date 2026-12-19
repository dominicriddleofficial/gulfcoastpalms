import { useState, useRef, useEffect } from "react";
import { MessageSquare, X, Send, Loader2 } from "lucide-react";
import { submitLead } from "@/lib/submit-lead";
import { trackEvent } from "@/lib/analytics";
import { chatBody, MAX_CHAT_INPUT, streamChat, type ChatMessage } from "@/lib/publicChat";

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-assistant`;

const ChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const active = useRef<AbortController | null>(null);
  const tooLong = input.trim().length > MAX_CHAT_INPUT;
  useEffect(() => () => active.current?.abort(), []);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (isOpen && inputRef.current) inputRef.current.focus();
  }, [isOpen]);

  // Reveal bubble after 5s OR after user scrolls 35% of the page,
  // whichever comes first. Prevents the bubble from competing with the
  // hero CTA on first paint (mobile conversion fix).
  useEffect(() => {
    let revealed = false;
    const reveal = () => {
      if (revealed) return;
      revealed = true;
      setIsVisible(true);
      window.removeEventListener("scroll", onScroll);
    };
    const onScroll = () => {
      const scrolled = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (scrolled / max >= 0.35) reveal();
    };
    onScroll();
    const timer = window.setTimeout(reveal, Math.max(0, 5000 - performance.now()));
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Check for contact info in message and auto-capture as lead
  const checkForContactInfo = (text: string) => {
    const phoneMatch = text.match(/\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
    const emailMatch = text.match(/[\w.-]+@[\w.-]+\.\w+/);
    if (phoneMatch || emailMatch) {
      trackEvent("chat_lead_captured", { source: "ai_chat" });
      submitLead({
        name: "Chat Visitor",
        phone: phoneMatch?.[0],
        email: emailMatch?.[0],
        source: "ai_chat",
        message: `Auto-captured from chat: ${text}`,
      }).catch(console.error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || tooLong || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const userMsg: ChatMessage = { role: "user", content: input.trim() };
    const transcript = [...messages, userMsg];
    setMessages(transcript);
    setInput("");
    setIsLoading(true);

    try {
      trackEvent("chat_message_sent", { source: "ai_chat" });
      checkForContactInfo(userMsg.content);
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: chatBody(messages, userMsg),
      });
      if (!resp.ok || !resp.body) throw new Error("Chat request failed");

      await streamChat(resp.body, (content) => {
        if (!controller.signal.aborted) setMessages([...transcript, { role: "assistant", content }]);
      });
    } catch {
      if (controller.signal.aborted) return;
      setMessages((prev) => [...prev, { role: "assistant", content: "Sorry, I'm having trouble right now. Please call us at (850) 910-1290 for immediate help!" }]);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setIsLoading(false);
    }
  };

  return (
    <>
      {/* Chat Bubble */}
      {!isOpen && isVisible && (
        <button
          onClick={() => { setIsOpen(true); trackEvent("chat_opened", { source: "chat_bubble" }); }}
          className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+5rem)] md:bottom-6 right-4 z-40 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 transition-all flex items-center justify-center animate-fade-in"
          aria-label="Open chat assistant"
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+5rem)] md:bottom-6 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in" style={{ height: "min(500px, calc(100vh - 10rem))" }}>
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-primary text-primary-foreground">
            <div>
              <p className="font-body font-semibold text-sm">Gulf Coast Palms</p>
              <p className="font-body text-xs opacity-80">Ask us anything!</p>
            </div>
            <button onClick={() => setIsOpen(false)} className="p-1 hover:bg-primary-foreground/20 rounded-lg transition-colors" aria-label="Close chat">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center py-6">
                <p className="font-body text-sm text-muted-foreground">👋 Hi! I'm the Gulf Coast Palms assistant.</p>
                <p className="font-body text-xs text-muted-foreground mt-1">Ask me about our services, pricing, or service areas.</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] px-3 py-2 rounded-xl font-body text-sm ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "bg-secondary text-secondary-foreground rounded-bl-sm"
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
              <div className="flex justify-start">
                <div className="bg-secondary px-3 py-2 rounded-xl rounded-bl-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-border p-3">
            {tooLong && <p role="alert" className="mb-2 text-sm">Please split your message into parts of 2,000 characters or fewer.</p>}
            <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-3 py-2 rounded-lg border border-input bg-background font-body text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={!input.trim() || tooLong || isLoading}
                className="p-2 rounded-lg bg-primary text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatWidget;
