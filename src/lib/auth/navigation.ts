export function normalizeInviteCode(value: unknown) {
  if (typeof value !== "string") return "";
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{6,12}$/.test(code) ? code : "";
}

export function invitePath(code: string) {
  return `/join/${encodeURIComponent(code)}`;
}

export function inviteQuery(code: string) {
  return code ? `?undangan=${encodeURIComponent(code)}` : "";
}

export function afterSignIn(code: string) {
  return code ? invitePath(code) : "/bills";
}
