import "server-only";
import type { BillMember } from "../../generated/prisma/client";
import { prisma, type Tx } from "../../lib/prisma";
import { forbidden, notFound } from "../errors";

type Client = Tx | typeof prisma;

/**
 * Kebijakan akses tagihan (PRD bagian 8).
 * - Bukan anggota → 404, agar keberadaan tagihan tidak bocor.
 * - Anggota tanpa izin → 403.
 * Dipanggil oleh setiap layanan, di dalam transaksi yang sama dengan perubahan datanya.
 */
export async function requireMember(billId: string, userId: string, db: Client = prisma): Promise<BillMember> {
  const member = await db.billMember.findUnique({ where: { billId_userId: { billId, userId } } });
  if (!member) throw notFound();
  return member;
}

export async function requireHost(billId: string, userId: string, db: Client = prisma) {
  const member = await requireMember(billId, userId, db);
  if (member.role !== "HOST") throw forbidden();
  return member;
}

/** Pelaku boleh bertindak atas dirinya sendiri; Host boleh bertindak atas anggota mana pun. */
export async function requireSelfOrHost(billId: string, actorId: string, targetUserId: string, db: Client = prisma) {
  const actor = await requireMember(billId, actorId, db);
  if (actorId !== targetUserId && actor.role !== "HOST") {
    throw forbidden("Anda hanya dapat mengubah data milik sendiri.");
  }
  return actor;
}
