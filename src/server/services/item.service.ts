import "server-only";
import { limits } from "../../domain/bill";
import { prisma } from "../../lib/prisma";
import type { CreateItemInput, UpdateItemInput } from "../../validations/item";
import { conflict, invalid, notFound } from "../errors";
import { requireHost, requireSelfOrHost } from "../policies/bill.policy";
import { loadBillOrThrow, lockBillRow, resetChangedPaymentStatuses } from "./bill.mapper";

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

export async function createItem(userId: string, input: CreateItemInput): Promise<{ id: string }> {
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

    const created = await tx.item.create({
      data: {
        billId: input.billId,
        name: input.name,
        price: input.price,
        qty: input.qty,
        eaters: input.eaterIds.length
          ? { createMany: { data: input.eaterIds.map((eaterId) => ({ userId: eaterId })) } }
          : undefined,
      },
      select: { id: true },
    });

    await resetChangedPaymentStatuses(tx, input.billId, before);
    return created;
  });
}

export async function updateItem(userId: string, input: UpdateItemInput): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    await requireHost(input.billId, userId, tx);
    await lockBillRow(tx, input.billId);
    const before = await loadBillOrThrow(tx, input.billId);
    assertUnlocked(before.locked);

    const existing = before.items.find((item) => item.id === input.itemId);
    if (!existing) throw notFound("Item tidak ditemukan.");

    const memberIds = new Set(before.members.map((member) => member.userId));
    assertValidEaters(memberIds, input.eaterIds);

    await tx.item.update({
      where: { id: input.itemId },
      data: {
        name: input.name,
        price: input.price,
        qty: input.qty,
        eaters: {
          deleteMany: {},
          ...(input.eaterIds.length
            ? { createMany: { data: input.eaterIds.map((eaterId) => ({ userId: eaterId })) } }
            : {}),
        },
      },
    });

    await resetChangedPaymentStatuses(tx, input.billId, before);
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
  });
}
