import "server-only";
import { prisma } from "../../lib/prisma";

export type UserProfileDto = {
  id: string;
  name: string;
  email: string;
};

function deriveName(name?: string | null, email?: string | null) {
  const cleaned = name?.trim().slice(0, 80);
  if (cleaned) return cleaned;
  const prefix = email?.split("@")[0]?.trim().slice(0, 80);
  return prefix || "Pengguna";
}

export async function getProfileById(userId: string): Promise<UserProfileDto | null> {
  return prisma.profile.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true },
  });
}

/**
 * Memastikan baris profil tersedia di tabel `profiles` setelah login/daftar.
 * Trigger `on_auth_user_created` seharusnya sudah membuatnya; ini pengaman tambahan.
 */
export async function ensureProfile(input: {
  id: string;
  email?: string | null;
  name?: string | null;
}): Promise<UserProfileDto> {
  const existing = await getProfileById(input.id);
  if (existing) return existing;

  const email = input.email?.trim() || `${input.id}@no-email.invalid`;
  const name = deriveName(input.name, input.email);

  return prisma.profile.upsert({
    where: { id: input.id },
    update: {},
    create: { id: input.id, name, email },
    select: { id: true, name: true, email: true },
  });
}
