import "server-only";
import { defaultAvatarColor, isAvatarColor, type AvatarColor } from "../../domain/profile";
import { prisma } from "../../lib/prisma";
import type { ProfileStatsDto, UserProfileDto } from "../../types/bill";
import { notFound } from "../errors";

export type { ProfileStatsDto, UserProfileDto };

const profileSelect = {
  id: true,
  name: true,
  email: true,
  avatarColor: true,
  onboardedAt: true,
  createdAt: true,
} as const;

function mapProfile(row: {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  onboardedAt: Date | null;
  createdAt: Date;
}): UserProfileDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarColor: isAvatarColor(row.avatarColor) ? row.avatarColor : defaultAvatarColor,
    onboarded: row.onboardedAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

function deriveName(name?: string | null, email?: string | null) {
  const cleaned = name?.trim().slice(0, 80);
  if (cleaned) return cleaned;
  const prefix = email?.split("@")[0]?.trim().slice(0, 80);
  return prefix || "Pengguna";
}

export async function getProfileById(userId: string): Promise<UserProfileDto | null> {
  const row = await prisma.profile.findUnique({
    where: { id: userId },
    select: profileSelect,
  });
  return row ? mapProfile(row) : null;
}

/**
 * Memastikan baris profil tersedia di tabel `profiles` setelah login/daftar.
 * Jika `markOnboarded` bernilai true (misal daftar lewat form email yang sudah
 * meminta nama), `onboardedAt` langsung diisi.
 */
export async function ensureProfile(input: {
  id: string;
  email?: string | null;
  name?: string | null;
  markOnboarded?: boolean;
}): Promise<UserProfileDto> {
  const existing = await prisma.profile.findUnique({
    where: { id: input.id },
    select: profileSelect,
  });

  if (existing) {
    if (input.markOnboarded && !existing.onboardedAt) {
      const updated = await prisma.profile.update({
        where: { id: input.id },
        data: {
          name: input.name?.trim().slice(0, 80) || existing.name,
          onboardedAt: new Date(),
        },
        select: profileSelect,
      });
      return mapProfile(updated);
    }
    return mapProfile(existing);
  }

  const email = input.email?.trim() || `${input.id}@no-email.invalid`;
  const name = deriveName(input.name, input.email);

  const created = await prisma.profile.upsert({
    where: { id: input.id },
    update: input.markOnboarded ? { name, onboardedAt: new Date() } : {},
    create: {
      id: input.id,
      name,
      email,
      avatarColor: defaultAvatarColor,
      onboardedAt: input.markOnboarded ? new Date() : null,
    },
    select: profileSelect,
  });
  return mapProfile(created);
}

/** Menyelesaikan langkah awal input nama setelah daftar (termasuk Google & undangan). */
export async function completeOnboarding(userId: string, name: string): Promise<UserProfileDto> {
  const existing = await prisma.profile.findUnique({ where: { id: userId }, select: { id: true } });
  if (!existing) throw notFound("Profil tidak ditemukan.");

  const updated = await prisma.profile.update({
    where: { id: userId },
    data: {
      name: name.trim(),
      onboardedAt: new Date(),
    },
    select: profileSelect,
  });
  return mapProfile(updated);
}

/** Memperbarui nama tampilan dan warna avatar profil pengguna. */
export async function updateProfile(
  userId: string,
  input: { name: string; avatarColor: AvatarColor },
): Promise<UserProfileDto> {
  const existing = await prisma.profile.findUnique({
    where: { id: userId },
    select: { id: true, onboardedAt: true },
  });
  if (!existing) throw notFound("Profil tidak ditemukan.");

  const updated = await prisma.profile.update({
    where: { id: userId },
    data: {
      name: input.name.trim(),
      avatarColor: input.avatarColor,
      ...(existing.onboardedAt ? {} : { onboardedAt: new Date() }),
    },
    select: profileSelect,
  });
  return mapProfile(updated);
}

export async function getProfileStats(userId: string): Promise<ProfileStatsDto> {
  const [hostedBills, joinedBills] = await Promise.all([
    prisma.billMember.count({ where: { userId, role: "HOST" } }),
    prisma.billMember.count({ where: { userId, role: "PESERTA" } }),
  ]);
  return {
    totalBills: hostedBills + joinedBills,
    hostedBills,
    joinedBills,
  };
}
