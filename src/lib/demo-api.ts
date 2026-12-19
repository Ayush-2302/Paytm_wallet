import { NextRequest, NextResponse } from "next/server";

// One shared synthetic workspace per Next.js process. Keep reads, resets and
// complete actions (including recommendation updates) in submission order.
const state = globalThis as typeof globalThis & { demoTail?: Promise<void> };

export function demoRoute(handler: (req: NextRequest) => Promise<Response>) {
  return async (req: NextRequest) => {
    const origin = req.headers.get("origin");
    if (req.method === "POST" && origin && origin !== req.nextUrl.origin &&
        origin !== req.nextUrl.protocol + "//" + req.headers.get("host")) {
      return NextResponse.json({ error: "Cross-origin action denied" }, { status: 403 });
    }
    const result = (state.demoTail ?? Promise.resolve()).then(() => handler(req));
    state.demoTail = result.then(() => {}, () => {});
    try {
      return await result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "Platform settlement sync is disabled") return NextResponse.json({ error: message }, { status: 403 });
      if (err instanceof SyntaxError) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
      if (message.startsWith("Insufficient")) return NextResponse.json({ error: message }, { status: 400 });
      if (message.startsWith("Wallet not found")) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
      if (message.startsWith("Idempotency conflict")) return NextResponse.json({ error: message }, { status: 409 });
      console.error("Wallet request failed", req.nextUrl.pathname, err);
      return NextResponse.json({ error: "Wallet service unavailable. Refresh to check the current balance." }, { status: 500 });
    }
  };
}
