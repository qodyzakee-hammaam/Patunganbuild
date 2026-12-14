import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { unauthenticated } from "../../server/errors";
import { createAuthClient } from "../supabase/server";

export type CurrentUser = { id: string; email: string | null };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Satu-satunya jalan mengambil identitas pengguna di sisi server (PRD bagian 7).
 * Memanggil `await io()` terlebih dahulu karena `supabase.auth.getClaims()`
 * membaca `Date.now()` untuk memverifikasi masa berlaku JWT, yang tidak boleh
 * dijalankan saat runtime prerender Partial Prefetching (Next.js 16).
 * Hasilnya di-cache per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  await io();
  const supabase = await createAuthClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims || typeof claims.sub !== "string" || !uuid.test(claims.sub)) return null;
  if (claims.role && claims.role !== "authenticated") return null;

  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
});

/** Seperti getCurrentUser, tetapi melempar UNAUTHENTICATED jika belum masuk. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw unauthenticated();
  return user;
}
