/**
 * Validate the remote website URL embedded in the Capacitor Android shell.
 * APP_URL is deployment configuration, never user input.
 */
export function normalizeMobileAppUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error("APP_URL must be a valid URL"); }
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password || url.search || url.hash) {
    throw new Error("APP_URL must be HTTPS and must not contain credentials, query parameters, or fragments");
  }
  return url.toString().replace(/\/$/, "");
}
