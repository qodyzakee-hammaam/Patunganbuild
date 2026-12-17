import "server-only";
import { limits } from "../../domain/bill";
import { prisma } from "../../lib/prisma";
import type { CreateItemInput, UpdateItemInput } from "../../validations/item";
import { conflict, invalid, notFound } from "../errors";
import { requireHost, requireSelfOrHost } from "../policies/bill.policy";
import { loadBillOrThrow, lockBillRow, resetChangedPaymentStatuses } from "./bill.mapper";
import { createNotifications } from "./notification.service";

function assertUnlocked(locked: boolean) {
  if (locked) throw conflict("Pilihan item sudah dikunci.");
}

function assertValidEaters(memberIds: Set<string>, eaterIds: string[]) {
  if (eaterIds.some((id) => !memberIds.has(id))) {
    throw invalid("Pemilih item harus merupakan anggota tagihan ini.", {
      eaterIds: ["Terdapat pengguna yang bukan anggota tagihan."],
    });
  }
}

type CreateItemServiceInput = Omit<CreateItemInput, "taxPercent" | "servicePercent"> & {
  taxPercent?: number;
  servicePercent?: number;
};

type UpdateItemServiceInput = Omit<UpdateItemInput, "taxPercent" | "servicePercent"> & {
  taxPercent?: number;
  servicePercent?: number;
};

export async function createItem(userId: string, input: CreateItemServiceInput): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    await requireHost(input.billId, userId, tx);
    await lockBillRow(tx, input.billId);
    const before = await loadBillOrThrow(tx, input.billId);
    assertUnlocked(before.locked);

    if (before.items.length >= limits.items) {
      throw conflict(`Jumlah item sudah mencapai batas (${limits.items}).`);
    }

    const memberIds = new Set(before.members.map((member) => member.userId));
    assertValidEaters(memberIds, input.eaterIds);

    const taxPercent = before.chargeMode === "PER_ITEM" ? (input.taxPercent ?? 0).toFixed(2) : "0.00";
    const servicePercent = before.chargeMode === "PER_ITEM" ? (input.servicePercent ?? 0).toFixed(2) : "0.00";

    const created = await tx.item.create({
      data: {
        billId: input.billId,
        name: input.name,
        price: input.price,
        qty: input.qty,
        taxPercent,
        servicePercent,
        eaters: input.eaterIds.length
          ? { createMany: { data: input.eaterIds.map((eaterId) => ({ userId: eaterId })) } }
          : undefined,
      },
      select: { id: true },
    });

    await resetChangedPaymentStatuses(tx, input.billId, before);
    const actorName = before.members.find((member) => member.userId === userId)?.user.name ?? "Host";
    await createNotifications(tx, {
      billId: input.billId,
      message: `${actorName} menambahkan item “${input.name}”.`,
      recipientIds: before.members.filter((member) => member.role === "PESERTA").map((member) => member.userId),
      excludeUserId: userId,
    });
    return created;
  });
}

export async function updateItem(userId: string, input: UpdateItemServiceInput): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    await requireHost(input.billId, userId, tx);
    await lockBillRow(tx, input.billId);
    const before = await loadBillOrThrow(tx, input.billId);
    assertUnlocked(before.locked);

    const existing = before.items.find((item) => item.id === input.itemId);
    if (!existing) throw notFound("Item tidak ditemukan.");

    const memberIds = new Set(before.members.map((member) => member.userId));
    assertValidEaters(memberIds, input.eaterIds);

    const taxPercent = before.chargeMode === "PER_ITEM" ? (input.taxPercent ?? 0).toFixed(2) : "0.00";
    const servicePercent = before.chargeMode === "PER_ITEM" ? (input.servicePercent ?? 0).toFixed(2) : "0.00";

    await tx.item.update({
      where: { id: input.itemId },
      data: {
        name: input.name,
        price: input.price,
        qty: input.qty,
        taxPercent,
        servicePercent,
        eaters: {
          deleteMany: {},
          ...(input.eaterIds.length
            ? { createMany: { data: input.eaterIds.map((eaterId) => ({ userId: eaterId })) } }
            : {}),
        },
      },
    });

    await resetChangedPaymentStatuses(tx, input.billId, before);
    const actorName = before.members.find((member) => member.userId === userId)?.user.name ?? "Host";
    await createNotifications(tx, {
      billId: input.billId,
      message: `${actorName} memperbarui item “${input.name}”.`,
      recipientIds: before.members.filter((member) => member.role === "PESERTA").map((member) => member.userId),
      excludeUserId: userId,
    });
    return { id: input.itemId };
  });
}

export async function deleteItem(userId: string, billId: string, itemId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await requireHost(billId, userId, tx);
    await lockBillRow(tx, billId);
    const before = await loadBillOrThrow(tx, billId);
    assertUnlocked(before.locked);

    const existing = before.items.find((item) => item.id === itemId);
    if (!existing) throw notFound("Item tidak ditemukan.");

    await tx.item.delete({ where: { id: itemId } });
    await resetChangedPaymentStatuses(tx, billId, before);
    const actorName = before.members.find((member) => member.userId === userId)?.user.name ?? "Host";
    await createNotifications(tx, {
      billId,
      message: `${actorName} menghapus item “${existing.name}”.`,
      recipientIds: before.members.filter((member) => member.role === "PESERTA").map((member) => member.userId),
      excludeUserId: userId,
    });
  });
}

/**
 * Menambah atau menghapus pilihan item untuk seorang anggota.
 * Peserta hanya boleh mengubah pilihannya sendiri; Host boleh mengubah siapa pun.
 */
export async function setItemEater(
  actorId: string,
  input: { billId: string; itemId: string; targetUserId?: string; included: boolean },
): Promise<void> {
  const targetUserId = input.targetUserId ?? actorId;

  await prisma.$transaction(async (tx) => {
    await requireSelfOrHost(input.billId, actorId, targetUserId, tx);
    await lockBillRow(tx, input.billId);
    const before = await loadBillOrThrow(tx, input.billId);
    assertUnlocked(before.locked);

    if (!before.members.some((member) => member.userId === targetUserId)) {
      throw notFound("Anggota tidak ditemukan pada tagihan ini.");
    }

    const item = before.items.find((entry) => entry.id === input.itemId);
    if (!item) throw notFound("Item tidak ditemukan.");

    const alreadyIncluded = item.eaters.some((eater) => eater.userId === targetUserId);
    if (alreadyIncluded === input.included) return;

    if (input.included) {
      await tx.itemEater.create({
        data: { itemId: input.itemId, userId: targetUserId },
      });
    } else {
      await tx.itemEater.delete({
        where: { itemId_userId: { itemId: input.itemId, userId: targetUserId } },
      });
    }

    await resetChangedPaymentStatuses(tx, input.billId, before);
    const actor = before.members.find((member) => member.userId === actorId);
    const actorName = actor?.user.name ?? "Anggota";
    const recipients = actor?.role === "HOST" ? [targetUserId] : [before.hostId];
    await createNotifications(tx, {
      billId: input.billId,
      message: `${actorName} ${input.included ? "memilih" : "membatalkan pilihan"} item “${item.name}”.`,
      recipientIds: recipients,
      excludeUserId: actorId,
    });
  });
}
