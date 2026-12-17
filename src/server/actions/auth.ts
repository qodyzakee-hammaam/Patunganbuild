"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { afterSignIn, inviteQuery } from "../../lib/auth/navigation";
import { createAuthClient } from "../../lib/supabase/server";
import type { ActionResult } from "../../types/bill";
import { loginSchema, registerSchema } from "../../validations/auth";
import { conflict, invalid } from "../errors";
import { ensureProfile } from "../services/profile.service";
import { parseInput, runAction } from "./helpers";

async function useSecureCookie() {
  const headerList = await headers();
  const forwardedProto = headerList.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto) return forwardedProto === "https";
  return process.env.NODE_ENV === "production";
}

function readMetadataName(metadata: Record<string, unknown> | undefined) {
  const candidate = metadata?.full_name ?? metadata?.name;
  return typeof candidate === "string" ? candidate : null;
}

export async function loginWithEmailAction(raw: unknown): Promise<ActionResult<{ redirectTo: string }>> {
  return runAction(async () => {
    const input = parseInput(loginSchema, raw);
    const supabase = await createAuthClient({ write: true, secure: await useSecureCookie() });
    if (!supabase) {
      throw conflict("Autentikasi Supabase belum dikonfigurasi. Periksa variabel lingkungan.");
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    if (error || !data.user) {
      throw invalid("Email atau kata sandi tidak cocok.");
    }

    const profile = await ensureProfile({
      id: data.user.id,
      email: data.user.email,
      name: readMetadataName(data.user.user_metadata),
    });

    revalidatePath("/", "layout");
    const invite = input.inviteCode ?? "";
    const redirectTo = profile.onboarded ? afterSignIn(invite) : `/onboarding${inviteQuery(invite)}`;
    return { redirectTo };
  });
}

export async function registerWithEmailAction(
  raw: unknown,
): Promise<ActionResult<{ needsConfirmation: boolean; redirectTo?: string; message?: string }>> {
  return runAction(async () => {
    const input = parseInput(registerSchema, raw);
    const supabase = await createAuthClient({ write: true, secure: await useSecureCookie() });
    if (!supabase) {
      throw conflict("Autentikasi Supabase belum dikonfigurasi. Periksa variabel lingkungan.");
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { full_name: input.name, name: input.name },
      },
    });

    if (error) {
      if (error.message.toLowerCase().includes("already registered")) {
        throw conflict("Email ini sudah terdaftar. Silakan masuk.");
      }
      throw invalid("Pendaftaran belum berhasil. Periksa email dan kata sandi kamu.");
    }

    if (data.session && data.user) {
      await ensureProfile({
        id: data.user.id,
        email: data.user.email,
        name: input.name,
        markOnboarded: true,
      });
      revalidatePath("/", "layout");
      return { needsConfirmation: false, redirectTo: afterSignIn(input.inviteCode ?? "") };
    }

    return {
      needsConfirmation: true,
      message: "Pendaftaran berhasil. Periksa kotak masuk email kamu untuk mengonfirmasi akun sebelum masuk.",
    };
  });
}

export async function logoutAction(): Promise<ActionResult<{ loggedOut: true }>> {
  return runAction(async () => {
    const supabase = await createAuthClient({ write: true, secure: await useSecureCookie() });
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error && error.name !== "AuthSessionMissingError") {
        throw conflict("Akun belum bisa dikeluarkan. Coba lagi.");
      }
    }
    revalidatePath("/", "layout");
    return { loggedOut: true };
  });
}
