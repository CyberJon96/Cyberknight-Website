type JsonObjectBody =
  | { kind: "ok"; data: Record<string, unknown> }
  | { kind: "invalid" }
  | { kind: "too-large" };

export async function readJsonObjectBody(request: Request, maxBytes: number): Promise<JsonObjectBody> {
  if (Number(request.headers.get("content-length")) > maxBytes) {
    return { kind: "too-large" };
  }
  if (!request.body) {
    return { kind: "invalid" };
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytesRead = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      bytesRead += value.byteLength;
      if (bytesRead > maxBytes) {
        void reader.cancel().catch(() => undefined);
        return { kind: "too-large" };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return { kind: "invalid" };
  }

  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return { kind: "invalid" };
  }
  return { kind: "ok", data: payload as Record<string, unknown> };
}
