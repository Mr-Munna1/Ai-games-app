import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ token: string; gameId: string; buildSha256: string; path: string[] }>;
};

async function proxy(request: Request, context: Context) {
  if (!["GET", "HEAD"].includes(request.method)) {
    return new NextResponse("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const runtimeValue = process.env.NEXT_PUBLIC_GAME_RUNTIME_ORIGIN;
  if (!runtimeValue) return NextResponse.json({ error: "Game runtime is not configured." }, { status: 503 });

  let runtimeOrigin: URL;
  try {
    runtimeOrigin = new URL(runtimeValue);
  } catch {
    return NextResponse.json({ error: "Game runtime URL is invalid." }, { status: 503 });
  }
  if (runtimeOrigin.protocol !== "https:" || runtimeOrigin.username || runtimeOrigin.password) {
    return NextResponse.json({ error: "Game runtime must use HTTPS." }, { status: 503 });
  }

  const { token, gameId, buildSha256, path } = await context.params;
  if (
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) ||
    !/^[0-9a-f-]{36}$/i.test(gameId) ||
    !/^[a-f0-9]{64}$/i.test(buildSha256) ||
    !Array.isArray(path) ||
    path.length === 0 ||
    path.some((part) => !part || part === "." || part === ".." || part.includes("\\\\") || part.includes("\0"))
  ) return new NextResponse("Invalid game asset path", { status: 400 });

  const upstreamUrl = new URL(
    `/preview/${token}/${gameId}/${path.map((part) => encodeURIComponent(part)).join("/")}`,
    runtimeOrigin,
  );
  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      cache: "no-store",
      redirect: "error",
    });
    const headers = new Headers();
    for (const name of ["content-type", "content-length", "content-encoding", "etag", "last-modified", "content-security-policy", "x-content-type-options", "referrer-policy"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    headers.set("Cache-Control", "no-store");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    return new NextResponse(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch {
    return NextResponse.json({ error: "Game asset delivery is temporarily unavailable." }, { status: 502 });
  }
}

export async function GET(request: Request, context: Context) {
  return proxy(request, context);
}

export async function HEAD(request: Request, context: Context) {
  return proxy(request, context);
}
