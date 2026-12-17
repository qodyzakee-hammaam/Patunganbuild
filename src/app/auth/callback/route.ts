import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { afterSignIn, inviteQuery } from "../../../lib/auth/navigation";
import { authErrorUrl, authRedirect, googleFlowCookie, readGoogleFlow, requestOrigin, shouldSetSecureCookies } from "../../../lib/auth/oauth";
import { createAuthClient } from "../../../lib/supabase/server";
import { syncAuthenticatedProfile } from "../../../server/queries/bills";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const flow = readGoogleFlow(new URLSearchParams(request.cookies.get(googleFlowCookie)?.value));
  const origin = requestOrigin(request);
  const secure = shouldSetSecureCookies(request);
  (await cookies()).set(googleFlowCookie, "", {
    httpOnly: true, sameSite: "lax", secure, path: "/auth/callback", maxAge: 0, expires: new Date(0),
  });

  if (code) {
    try {
      const supabase = await createAuthClient({ write: true, secure });
      if (!supabase) return authRedirect(authErrorUrl(origin, flow, "unavailable"));
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user) {
        const metaName = data.user.user_metadata?.full_name ?? data.user.user_metadata?.name;
        const profile = await syncAuthenticatedProfile({
          id: data.user.id,
          email: data.user.email,
          name: typeof metaName === "string" ? metaName : null,
        });
        const target = profile.onboarded ? afterSignIn(flow.invite) : `/onboarding${inviteQuery(flow.invite)}`;
        return authRedirect(new URL(target, origin));
      }
    } catch (error) {
      console.error("[patungan:oauth-callback]", error instanceof Error ? error.message : "Unexpected error");
      return authRedirect(authErrorUrl(origin, flow, "failed"));
    }
  }

  return authRedirect(authErrorUrl(origin, flow, "failed"));
}
