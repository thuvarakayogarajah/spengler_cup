export type ChatMessage = { role: "user" | "assistant"; content: string };

export class ChatError extends Error {
  public status: number;

  constructor(status: number, detail: string | null) {
    super(detail ?? `Chat failed (${status})`);
    this.status = status;
  }
}

/** Sends the conversation to POST /api/v1/chat and hands each piece of the answer to onText as it arrives. */
export async function askHitsch(messages: ChatMessage[], onText: (text: string) => void, signal?: AbortSignal): Promise<void> {
  const response = await fetch("/api/v1/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // The backend accepts at most 12 messages and no empty ones.
    body: JSON.stringify({ messages: messages.filter((m) => m.content.trim()).slice(-12) }),
    signal,
  });
  if (!response.ok || !response.body) {
    const detail = await response.json().then((data) => data.detail).catch(() => null);
    throw new ChatError(response.status, typeof detail === "string" ? detail : null);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onText(decoder.decode(value, { stream: true }));
  }
}
