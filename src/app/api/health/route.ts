import { NextResponse } from "next/server";
export async function GET() {
  return NextResponse.json({ ok: true, app: "Chess Uz", timestamp: new Date().toISOString() });
}
