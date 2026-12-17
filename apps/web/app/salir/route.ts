import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase-server";

export async function POST(request: Request) {
  await (await authClient()).auth.signOut();
  return NextResponse.redirect(new URL("/entrar", request.url), { status: 303 });
}
