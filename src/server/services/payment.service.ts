import "server-only";
import { summarizeBill } from "../../domain/split";
import type { PaymentStatus } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { conflict, forbidden, notFound } from "../errors";
import { requireHost, requireMember } from "../policies/bill.policy";
import { loadBillOrThrow, lockBillRow, toSplitSnapshot } from "./bill.mapper";
import { createNotifications } from "./notification.service";

/** Peserta menandai pembayarannya sudah dikirim: BELUM → MENUNGGU. */
export async function claimPayment(billId: string, userId: string): Promise<{ status: PaymentStatus }> {
  return prisma.$transaction(async (tx) => {
    const member = await requireMember(billId, userId, tx);
    if (member.role !== "PESERTA") {
      throw forbidden("Host tidak perlu mengklaim pembayaran.");
    }

    await lockBillRow(tx, billId);
    const bill = await loadBillOrThrow(tx, billId);
    if (!bill.locked) throw conflict("Host perlu mengunci pilihan terlebih dahulu.");

    const current = bill.members.find((entry) => entry.userId === userId);
    if (!current || current.status !== "BELUM") {
      throw conflict("Status pembayaran sudah berubah atau tidak tersedia.");
    }

    const share = summarizeBill(toSplitSnapshot(bill)).members.find((entry) => entry.id === userId);
    if (!share || share.total <= 0) {
      throw conflict("Tidak ada tagihan yang perlu dibayar.");
    }

    const updated = await tx.billMember.update({
      where: { billId_userId: { billId, userId } },
      data: { status: "MENUNGGU" },
      select: { status: true },
    });
    await createNotifications(tx, {
      billId,
      message: `${current.user.name} menandai pembayarannya sudah dikirim.`,
      destination: "SETTLE",
      recipientIds: [bill.hostId],
      excludeUserId: userId,
    });
    return updated;
  });
}

/** Host mengonfirmasi pembayaran Peserta: MENUNGGU → LUNAS. */
export async function confirmPayment(
  billId: string,
  actorId: string,
  targetUserId: string,
): Promise<{ status: PaymentStatus }> {
  return prisma.$transaction(async (tx) => {
    await requireHost(billId, actorId, tx);
    await lockBillRow(tx, billId);
    const bill = await loadBillOrThrow(tx, billId);

    if (!bill.locked) throw conflict("Host perlu mengunci pilihan terlebih dahulu.");

    const target = bill.members.find((entry) => entry.userId === targetUserId);
    if (!target) throw notFound("Anggota tidak ditemukan pada tagihan ini.");
    if (target.role !== "PESERTA" || target.status !== "MENUNGGU") {
      throw conflict("Status pembayaran sudah berubah atau tidak menunggu konfirmasi.");
    }

    const share = summarizeBill(toSplitSnapshot(bill)).members.find((entry) => entry.id === targetUserId);
    if (!share || share.total <= 0) {
      throw conflict("Anggota ini tidak memiliki tagihan yang perlu dikonfirmasi.");
    }

    const updated = await tx.billMember.update({
      where: { billId_userId: { billId, userId: targetUserId } },
      data: { status: "LUNAS" },
      select: { status: true },
    });
    const actorName = bill.members.find((entry) => entry.userId === actorId)?.user.name ?? "Host";
    await createNotifications(tx, {
      billId,
      message: `${actorName} mengonfirmasi pembayaran ${target.user.name}.`,
      destination: "SETTLE",
      recipientIds: [targetUserId],
      excludeUserId: actorId,
    });
    return updated;
  });
}

/** Host mengembalikan status pembayaran Peserta menjadi BELUM (misal jika salah klik). */
export async function resetPayment(
  billId: string,
  actorId: string,
  targetUserId: string,
): Promise<{ status: PaymentStatus }> {
  return prisma.$transaction(async (tx) => {
    await requireHost(billId, actorId, tx);
    await lockBillRow(tx, billId);
    const bill = await loadBillOrThrow(tx, billId);

    const target = bill.members.find((entry) => entry.userId === targetUserId);
    if (!target) throw notFound("Anggota tidak ditemukan pada tagihan ini.");
    if (target.role !== "PESERTA") throw conflict("Status pembayaran Host tidak dapat diubah.");

    const updated = await tx.billMember.update({
      where: { billId_userId: { billId, userId: targetUserId } },
      data: { status: "BELUM" },
      select: { status: true },
    });
    const actorName = bill.members.find((entry) => entry.userId === actorId)?.user.name ?? "Host";
    await createNotifications(tx, {
      billId,
      message: `${actorName} mengatur ulang status pembayaran ${target.user.name}.`,
      destination: "SETTLE",
      recipientIds: [targetUserId],
      excludeUserId: actorId,
    });
    return updated;
  });
}
