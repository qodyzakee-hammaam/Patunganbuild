import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { authErrorUrl, authRedirect, googleFlowCookie, hasForeignOrigin, readGoogleFlow, requestOrigin, shouldSetSecureCookies } from "../../../lib/auth/oauth";
import { createAuthClient } from "../../../lib/supabase/server";

export async function POST(request: NextRequest) {
  if (hasForeignOrigin(request)) return new Response(null, { status: 403 });

  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });

  const origin = requestOrigin(request);
  const flow = readGoogleFlow(form);
  const secure = shouldSetSecureCookies(request);
  try {
    const supabase = await createAuthClient({ write: true, secure });
    if (!supabase) return authRedirect(authErrorUrl(origin, flow, "unavailable"));

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: new URL("/auth/callback", origin).href, skipBrowserRedirect: true },
    });
    if (error || !data.url) return authRedirect(authErrorUrl(origin, flow, "failed"));

    const context = new URLSearchParams({
      undangan: flow.invite,
      intent: flow.register ? "register" : "login",
    });
    (await cookies()).set(googleFlowCookie, context.toString(), {
      httpOnly: true, sameSite: "lax", secure, path: "/auth/callback", maxAge: 600,
    });
    return authRedirect(data.url);
  } catch {
    return authRedirect(authErrorUrl(origin, flow, "failed"));
  }
}
