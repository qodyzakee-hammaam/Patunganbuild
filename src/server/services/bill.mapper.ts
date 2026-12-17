import "server-only";
import { percentToBasisPoints } from "../../domain/money";
import { defaultAvatarColor, isAvatarColor } from "../../domain/profile";
import { settleWithHost } from "../../domain/settle";
import { changedTotals, summarizeBill } from "../../domain/split";
import type { Prisma } from "../../generated/prisma/client";
import type { Tx } from "../../lib/prisma";
import type { BillDetailDto, BillItemDto, BillListItemDto, BillMemberDto } from "../../types/bill";
import { notFound } from "../errors";

export const billDetailInclude = {
  members: {
    include: { user: { select: { id: true, name: true, avatarColor: true } } },
    orderBy: [{ role: "asc" }, { joinedAt: "asc" }, { userId: "asc" }],
  },
  items: {
    include: { eaters: { select: { userId: true } } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  },
} satisfies Prisma.BillInclude;

export type LoadedBill = Prisma.BillGetPayload<{ include: typeof billDetailInclude }>;

/** Mengunci baris tagihan selama transaksi agar perubahan bersamaan terurut. */
export async function lockBillRow(tx: Tx, billId: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.bills WHERE id = ${billId}::uuid FOR UPDATE
  `;
  if (!rows.length) throw notFound();
}

export async function loadBillOrThrow(tx: Tx, billId: string) {
  const bill = await tx.bill.findUnique({
    where: { id: billId },
    include: billDetailInclude,
  });
  if (!bill) throw notFound();
  return bill;
}

export function formatIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function toSplitSnapshot(bill: LoadedBill) {
  return {
    chargeMode: bill.chargeMode,
    taxBp: percentToBasisPoints(bill.taxPercent.toString()),
    serviceBp: percentToBasisPoints(bill.servicePercent.toString()),
    members: bill.members.map((member): BillMemberDto => ({
      id: member.userId,
      name: member.user.name,
      avatarColor: isAvatarColor(member.user.avatarColor) ? member.user.avatarColor : defaultAvatarColor,
      role: member.role,
      status: member.status,
    })),
    items: bill.items.map((item): BillItemDto => ({
      id: item.id,
      name: item.name,
      price: item.price,
      qty: item.qty,
      taxBp: percentToBasisPoints(item.taxPercent.toString()),
      serviceBp: percentToBasisPoints(item.servicePercent.toString()),
      eaterIds: item.eaters.map((eater) => eater.userId),
    })),
  };
}

export function toBillDetailDto(bill: LoadedBill, viewerId: string): BillDetailDto {
  const snapshot = toSplitSnapshot(bill);
  const summary = summarizeBill(snapshot);
  const viewer = bill.members.find((member) => member.userId === viewerId);
  if (!viewer) throw notFound();

  return {
    id: bill.id,
    title: bill.title,
    date: formatIsoDate(bill.billDate),
    inviteCode: bill.inviteCode,
    chargeMode: bill.chargeMode,
    taxBp: snapshot.taxBp,
    serviceBp: snapshot.serviceBp,
    locked: bill.locked,
    hostId: bill.hostId,
    viewerRole: viewer.role,
    viewerStatus: viewer.status,
    members: summary.members,
    items: snapshot.items,
    summary: {
      subtotal: summary.subtotal,
      tax: summary.tax,
      service: summary.service,
      total: summary.total,
      unassigned: summary.unassigned,
    },
    transfers: settleWithHost(bill.hostId, summary.members),
  };
}

export function toBillListItemDto(bill: LoadedBill, viewerId: string): BillListItemDto {
  const snapshot = toSplitSnapshot(bill);
  const summary = summarizeBill(snapshot);
  const viewer = summary.members.find((member) => member.id === viewerId);
  if (!viewer) throw notFound();

  return {
    id: bill.id,
    title: bill.title,
    date: formatIsoDate(bill.billDate),
    inviteCode: bill.inviteCode,
    chargeMode: bill.chargeMode,
    taxBp: snapshot.taxBp,
    serviceBp: snapshot.serviceBp,
    locked: bill.locked,
    role: viewer.role,
    status: viewer.status,
    memberCount: bill.members.length,
    itemCount: bill.items.length,
    total: summary.total,
    myTotal: viewer.total,
  };
}

/**
 * Mereset status pembayaran menjadi BELUM bagi anggota yang nominal tagihannya
 * berubah setelah item atau pilihan pesanan diperbarui.
 */
export async function resetChangedPaymentStatuses(tx: Tx, billId: string, before: LoadedBill) {
  const after = await loadBillOrThrow(tx, billId);
  const affectedUserIds = changedTotals(toSplitSnapshot(before), toSplitSnapshot(after));
  if (affectedUserIds.length) {
    await tx.billMember.updateMany({
      where: { billId, userId: { in: affectedUserIds }, status: { not: "BELUM" } },
      data: { status: "BELUM" },
    });
  }
  return after;
}
