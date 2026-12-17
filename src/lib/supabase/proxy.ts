import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { inviteQuery, normalizeInviteCode } from "../auth/navigation";
import { shouldSetSecureCookies } from "../auth/oauth";

const protectedPrefixes = ["/bills", "/join", "/profile", "/onboarding"];

function isProtectedPath(pathname: string) {
  return protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function loginRedirectUrl(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const fromPath = pathname.startsWith("/join/") ? normalizeInviteCode(pathname.slice("/join/".length)) : "";
  const fromQuery = normalizeInviteCode(searchParams.get("undangan"));
  const code = fromPath || fromQuery;
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = inviteQuery(code);
  return url;
}

/**
 * Menyegarkan sesi Supabase Auth lewat cookie dan melindungi rute `(app)`
 * (`/bills`, `/join`) agar pengguna yang belum masuk diarahkan ke `/login`.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return response;

  const secure = shouldSetSecureCookies(request);
  const supabase = createServerClient(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data, error } = await supabase.auth.getClaims();
  const authenticated = !error && typeof data?.claims?.sub === "string";

  if (!authenticated && isProtectedPath(request.nextUrl.pathname)) {
    const redirectResponse = NextResponse.redirect(loginRedirectUrl(request));
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  }

  return response;
}
