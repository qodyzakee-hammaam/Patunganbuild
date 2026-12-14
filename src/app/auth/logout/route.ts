import type { NextRequest } from "next/server";
import { hasForeignOrigin, noStore, shouldSetSecureCookies } from "../../../lib/auth/oauth";
import { createAuthClient } from "../../../lib/supabase/server";

export async function POST(request: NextRequest) {
  if (hasForeignOrigin(request)) return new Response(null, { status: 403, headers: noStore });

  try {
    const supabase = await createAuthClient({ write: true, secure: shouldSetSecureCookies(request) });
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error && error.name !== "AuthSessionMissingError") {
        return new Response(null, { status: 502, headers: noStore });
      }
    }
    return new Response(null, { status: 204, headers: noStore });
  } catch {
    return new Response(null, { status: 502, headers: noStore });
  }
}
