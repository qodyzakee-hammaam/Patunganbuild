import "server-only";
import { limits } from "../../domain/bill";
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import type { InvitationPreviewDto } from "../../types/bill";
import { conflict, notFound } from "../errors";
import { requireHost } from "../policies/bill.policy";
import { formatIsoDate, loadBillOrThrow, lockBillRow, resetChangedPaymentStatuses } from "./bill.mapper";
import { createNotifications } from "./notification.service";

/** Ringkasan minimal undangan sebelum bergabung (tanpa membocorkan item atau email anggota). */
export async function getInvitationPreview(code: string, userId: string): Promise<InvitationPreviewDto | null> {
  const bill = await prisma.bill.findUnique({
    where: { inviteCode: code },
    select: {
      id: true,
      title: true,
      billDate: true,
      locked: true,
      host: { select: { name: true } },
      members: { select: { userId: true } },
    },
  });
  if (!bill) return null;

  return {
    billId: bill.id,
    title: bill.title,
    date: formatIsoDate(bill.billDate),
    hostName: bill.host.name,
    memberCount: bill.members.length,
    locked: bill.locked,
    alreadyMember: bill.members.some((member) => member.userId === userId),
  };
}

export async function joinBillByCode(
  userId: string,
  code: string,
): Promise<{ billId: string; alreadyMember: boolean }> {
  const profile = await prisma.profile.findUnique({ where: { id: userId }, select: { id: true, name: true } });
  if (!profile) throw conflict("Profil pengguna belum tersedia. Coba masuk ulang.");

  const found = await prisma.bill.findUnique({
    where: { inviteCode: code },
    select: { id: true },
  });
  if (!found) throw notFound("Kode undangan tidak ditemukan.");

  try {
    return await prisma.$transaction(async (tx) => {
      await lockBillRow(tx, found.id);
      const bill = await tx.bill.findUnique({
        where: { id: found.id },
        select: {
          id: true,
          hostId: true,
          locked: true,
          members: { select: { userId: true } },
        },
      });
      if (!bill) throw notFound("Kode undangan tidak ditemukan.");

      if (bill.members.some((member) => member.userId === userId)) {
        return { billId: bill.id, alreadyMember: true };
      }

      if (bill.locked) {
        throw conflict("Tagihan sudah dikunci dan tidak menerima peserta baru.");
      }

      if (bill.members.length >= limits.members) {
        throw conflict(`Jumlah anggota sudah mencapai batas (${limits.members}).`);
      }

      await tx.billMember.create({
        data: { billId: bill.id, userId, role: "PESERTA", status: "BELUM" },
      });
      await createNotifications(tx, {
        billId: bill.id,
        message: `${profile.name} bergabung sebagai peserta.`,
        recipientIds: [bill.hostId],
        excludeUserId: userId,
      });
      return { billId: bill.id, alreadyMember: false };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { billId: found.id, alreadyMember: true };
    }
    throw error;
  }
}

export async function removeMember(billId: string, actorId: string, targetUserId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await requireHost(billId, actorId, tx);
    await lockBillRow(tx, billId);
    const before = await loadBillOrThrow(tx, billId);

    if (before.locked) throw conflict("Pilihan item sudah dikunci.");

    const target = before.members.find((member) => member.userId === targetUserId);
    if (!target) throw notFound("Anggota tidak ditemukan pada tagihan ini.");
    if (target.role === "HOST") throw conflict("Host tidak dapat dihapus dari tagihan.");

    await tx.itemEater.deleteMany({
      where: { userId: targetUserId, item: { billId } },
    });
    await tx.notification.deleteMany({
      where: { billId, recipientId: targetUserId },
    });
    await tx.billMember.delete({
      where: { billId_userId: { billId, userId: targetUserId } },
    });

    await resetChangedPaymentStatuses(tx, billId, before);
  });
}
