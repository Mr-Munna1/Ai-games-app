const encoder = new TextEncoder();

function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value) || value.length > 4096) {
    throw new Error("Invalid base64url value");
  }
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encodeText(bytes) {
  return new TextDecoder().decode(bytes);
}

async function verifyToken(token, secret, gameId) {
  if (typeof token !== "string" || token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || parts[0].length > 2048 || parts[1].length !== 43) return null;
  let payloadBytes;
  let signature;
  try {
    payloadBytes = decodeBase64Url(parts[0]);
    signature = decodeBase64Url(parts[1]);
  } catch {
    return null;
  }
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const valid = await crypto.subtle.verify("HMAC", key, signature, encoder.encode(parts[0]));
  if (!valid) return null;

  try {
    if (payloadBytes.length > 2048 || signature.length !== 32) return null;
    const payload = JSON.parse(encodeText(payloadBytes));
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
    const now = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== "game-preview" ||
      payload.gameId !== gameId ||
      !Number.isSafeInteger(payload.exp) ||
      payload.exp <= now ||
      payload.exp > now + 10 * 60 ||
      typeof payload.buildSha256 !== "string" ||
      !/^[a-f0-9]{64}$/i.test(payload.buildSha256)
    ) return null;
    return payload;
  } catch {
    return null;
  }
}

function contentType(path) {
  const extension = path.toLowerCase().split(".").pop();
  return ({
    html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8",
    mjs: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8",
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
    gif: "image/gif", svg: "image/svg+xml", ico: "image/x-icon",
    mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", mp4: "video/mp4",
    webm: "video/webm", wasm: "application/wasm", woff: "font/woff",
    woff2: "font/woff2", ttf: "font/ttf", txt: "text/plain; charset=utf-8",
  })[extension] ?? "application/octet-stream";
}

// Unity WebGL can ship pre-compressed build files (Build/game.wasm.br, game.data.gz).
// Only these names get Content-Encoding, so games that unpack their own .gz assets keep working.
export function describeFile(path) {
  const match = /^(.+\.(?:js|wasm|data|symbols\.json))\.(br|gz)$/i.exec(path);
  if (!match) return { type: contentType(path), encoding: null };
  return { type: contentType(match[1]), encoding: match[2].toLowerCase() === "br" ? "br" : "gzip" };
}

function headersFor(path, platformOrigin) {
  return {
    "Content-Type": describeFile(path).type,
    // The sandboxed iframe has an opaque ("null") origin, so fetch/XHR of the game's own
    // files is cross-origin. Access is still gated by the signed token in the URL.
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": [
      "default-src 'self' data: blob:",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "media-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self' data: blob:",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      `frame-ancestors ${platformOrigin}`,
    ].join("; "),
  };
}

export default {
  async fetch(request, env) {
    if (!["GET", "HEAD"].includes(request.method)) {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    if (!env.RUNTIME_BUILDS || !env.GAME_RUNTIME_SIGNING_SECRET || !env.PLATFORM_ORIGIN) {
      return new Response("Runtime is not configured", { status: 503 });
    }

    let platformOrigin;
    try {
      const configuredPlatform = new URL(env.PLATFORM_ORIGIN);
      if (configuredPlatform.protocol !== "https:" || configuredPlatform.origin !== env.PLATFORM_ORIGIN) throw new Error("Invalid platform origin");
      platformOrigin = configuredPlatform.origin;
    } catch {
      return new Response("Runtime origin policy is invalid", { status: 503 });
    }

    const url = new URL(request.url);
    const parts = url.pathname.split("/");
    if (parts.length < 5 || parts[1] !== "preview") return new Response("Not found", { status: 404 });
    const token = parts[2];
    const gameId = parts[3];
    if (!/^[0-9a-f-]{36}$/i.test(gameId)) return new Response("Not found", { status: 404 });

    const payload = await verifyToken(token, env.GAME_RUNTIME_SIGNING_SECRET, gameId);
    if (!payload) return new Response("Preview link is invalid or expired", { status: 403 });

    let filePath;
    try {
      filePath = parts.slice(4).map((part) => decodeURIComponent(part)).join("/");
    } catch {
      return new Response("Invalid path", { status: 400 });
    }
    const segments = filePath.split("/");
    if (!filePath || filePath.length > 1024 || segments.some((part) => !part || part.length > 255 || part === "." || part === ".." || part.includes("\\") || part.includes("\0"))) {
      return new Response("Invalid path", { status: 400 });
    }

    const key = `${gameId}/${payload.buildSha256}/${filePath}`;
    const object = await env.RUNTIME_BUILDS.get(key);
    if (!object) return new Response("File not found", { status: 404 });

    const headers = new Headers(headersFor(filePath, platformOrigin));
    object.writeHttpMetadata(headers);
    const { type, encoding } = describeFile(filePath);
    // Object metadata is untrusted: restore every runtime security policy after it is applied.
    for (const [name, value] of Object.entries(headersFor(filePath, platformOrigin))) {
      headers.set(name, value);
    }
    headers.set("Content-Type", type);
    if (encoding) headers.set("Content-Encoding", encoding);
    else headers.delete("Content-Encoding");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    headers.set("Cache-Control", "private, no-store");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    // "manual" tells Cloudflare the body is already compressed and must not be encoded again.
    return new Response(request.method === "HEAD" ? null : object.body, {
      headers,
      ...(encoding ? { encodeBody: "manual" } : {}),
    });
  },
};
