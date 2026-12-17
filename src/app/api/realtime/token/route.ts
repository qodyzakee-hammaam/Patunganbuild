import { NextResponse } from "next/server";
import { noStore } from "../../../../lib/auth/oauth";
import { createAuthClient } from "../../../../lib/supabase/server";

/**
 * Mengembalikan access token JWT berumur pendek milik sesi saat ini
 * agar klien Supabase Realtime di browser berjalan sebagai role `authenticated`
 * tanpa perlu membuka cookie `httpOnly` ke `document.cookie`.
 */
export async function GET() {
  const supabase = await createAuthClient();
  if (!supabase) {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: noStore });
  }

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || typeof claimsData?.claims?.sub !== "string") {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401, headers: noStore });
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (sessionError || !session?.access_token) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401, headers: noStore });
  }

  return NextResponse.json(
    {
      accessToken: session.access_token,
      expiresAt: session.expires_at ?? null,
    },
    { status: 200, headers: noStore },
  );
}
