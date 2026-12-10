export type PublicChatMessage = { role: "user" | "assistant"; content: string };
export function validatePublicChat(value: unknown): PublicChatMessage[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) return null;
  const messages: PublicChatMessage[] = [];
  let size = 0;
  for (const item of value) {
    if (!item || typeof item !== "object" || !["user","assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 2000) return null;
    size += item.content.length;
    if (size > 12000) return null;
    messages.push({ role: item.role, content: item.content });
  }
  return messages[messages.length - 1]?.role === "user" ? messages : null;
}
