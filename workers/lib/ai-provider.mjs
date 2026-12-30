/**
 * Shared validation for the server-side OpenAI-compatible AI provider boundary.
 * Provider configuration is trusted deployment input, but malformed or unsafe
 * endpoints must fail closed before any secret-bearing request is sent.
 */
export function resolveAiChatCompletionsEndpoint(baseUrl) {
  if (typeof baseUrl !== "string" || !baseUrl.trim()) {
    throw new Error("AI provider base URL is required");
  }
  const endpoint = new URL(baseUrl);
  const localHttp = endpoint.protocol === "http:" &&
    (endpoint.hostname === "localhost" || endpoint.hostname === "127.0.0.1" || endpoint.hostname === "[::1]");
  if (endpoint.protocol !== "https:" && !localHttp) {
    throw new Error("AI provider endpoint must use HTTPS");
  }
  if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error("AI provider endpoint must not contain credentials, query parameters, or fragments");
  }
  endpoint.pathname = endpoint.pathname.replace(/\/+$/, "") + "/chat/completions";
  return endpoint;
}

export function readChatCompletionContent(payload, maxLength) {
  if (!payload || typeof payload !== "object" || !Number.isSafeInteger(maxLength) || maxLength < 1) return null;
  const choices = payload.choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return null;
  const message = choices[0].message;
  if (!message || typeof message !== "object" || typeof message.content !== "string") return null;
  if (!message.content.length || message.content.length > maxLength) return null;
  return message.content;
}
