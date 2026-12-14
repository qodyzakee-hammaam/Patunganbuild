import { NextResponse, type NextRequest } from "next/server";
import { normalizeInviteCode } from "./navigation";

export const googleFlowCookie = "patungan-google-flow";
export const noStore = { "Cache-Control": "private, no-store, max-age=0" };

export function readGoogleFlow(data: URLSearchParams | FormData) {
  return { invite: normalizeInviteCode(data.get("undangan")), register: data.get("intent") === "register" };
}

export function authErrorUrl(origin: string, flow: ReturnType<typeof readGoogleFlow>, error: "unavailable" | "failed") {
  const url = new URL(flow.register ? "/register" : "/login", origin);
  if (flow.invite) url.searchParams.set("undangan", flow.invite);
  url.searchParams.set("google", error);
  return url;
}

export function authRedirect(destination: URL | string) {
  return NextResponse.redirect(destination, { status: 303, headers: noStore });
}

export function shouldSetSecureCookies(request: NextRequest) {
  return request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
}

export function requestOrigin(request: NextRequest) {
  const host = request.headers.get("host");
  const protocol = shouldSetSecureCookies(request) ? "https:" : "http:";
  if (host && /^[a-z\d.:[\]-]+$/i.test(host)) {
    const url = `${protocol}//${host}`;
    if (URL.canParse(url)) return new URL(url).origin;
  }
  return request.nextUrl.origin;
}

export function hasForeignOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== requestOrigin(request);
}
