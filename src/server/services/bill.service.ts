import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import type { BillDetailDto, BillListItemDto } from "../../types/bill";
import type { CreateBillInput, UpdateBillChargesInput } from "../../validations/bill";
import { conflict, notFound } from "../errors";
import { requireHost, requireMember } from "../policies/bill.policy";
import {
  billDetailInclude,
  loadBillOrThrow,
  lockBillRow,
  resetChangedPaymentStatuses,
  toBillDetailDto,
  toBillListItemDto,
} from "./bill.mapper";
import { createNotifications } from "./notification.service";

const inviteAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInviteCode(length = 8) {
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += inviteAlphabet[bytes[i] % inviteAlphabet.length];
  }
  return code;
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function listBillsForUser(userId: string): Promise<BillListItemDto[]> {
  const bills = await prisma.bill.findMany({
    where: { members: { some: { userId } } },
    include: billDetailInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return bills.map((bill) => toBillListItemDto(bill, userId));
}

export async function getBillDetail(billId: string, userId: string): Promise<BillDetailDto> {
  await requireMember(billId, userId);
  const bill = await prisma.bill.findUnique({
    where: { id: billId },
    include: billDetailInclude,
  });
  if (!bill) throw notFound();
  return toBillDetailDto(bill, userId);
}

/**
 * Membuat tagihan baru dan langsung memasukkan pembuatnya sebagai HOST
 * dalam satu transaksi (PRD bagian 5).
 */
type CreateBillServiceInput = Omit<CreateBillInput, "chargeMode" | "taxPercent" | "servicePercent"> & {
  chargeMode?: CreateBillInput["chargeMode"];
  taxPercent?: number;
  servicePercent?: number;
};

export async function createBill(userId: string, input: CreateBillServiceInput): Promise<{ id: string; inviteCode: string }> {
  const profile = await prisma.profile.findUnique({ where: { id: userId }, select: { id: true, name: true } });
  if (!profile) throw conflict("Profil pengguna belum tersedia. Coba masuk ulang.");

  const billDate = new Date(`${input.date}T00:00:00.000Z`);
  const chargeMode = input.chargeMode ?? "BILL";
  const taxPercent = chargeMode === "BILL" ? (input.taxPercent ?? 0).toFixed(2) : "0.00";
  const servicePercent = chargeMode === "BILL" ? (input.servicePercent ?? 0).toFixed(2) : "0.00";

  for (let attempt = 0; attempt < 5; attempt++) {
    const inviteCode = generateInviteCode();
    try {
      return await prisma.$transaction(async (tx) => {
        const bill = await tx.bill.create({
          data: {
            title: input.title,
            billDate,
            chargeMode,
            taxPercent,
            servicePercent,
            hostId: userId,
            inviteCode,
            members: {
              create: {
                userId,
                role: "HOST",
                status: "BELUM",
              },
            },
          },
          select: { id: true, inviteCode: true },
        });
        return bill;
      });
    } catch (error) {
      if (isUniqueConstraintError(error) && attempt < 4) continue;
      throw error;
    }
  }

  throw conflict("Gagal membuat kode undangan unik. Coba lagi.");
}

export async function setBillLock(billId: string, userId: string, locked: boolean): Promise<{ locked: boolean }> {
  return prisma.$transaction(async (tx) => {
    await requireHost(billId, userId, tx);
    await lockBillRow(tx, billId);
    const bill = await loadBillOrThrow(tx, billId);

    if (locked && (!bill.items.length || bill.items.some((item) => !item.eaters.length))) {
      throw conflict("Tetapkan minimal satu anggota pada setiap item sebelum mengunci.");
    }

    if (bill.locked === locked) return { locked };

    const updated = await tx.bill.update({
      where: { id: billId },
      data: { locked },
      select: { locked: true },
    });
    const actorName = bill.members.find((member) => member.userId === userId)?.user.name ?? "Host";
    await createNotifications(tx, {
      billId,
      message: `${actorName} ${locked ? "mengunci pilihan item" : "membuka kembali pilihan item"}.`,
      destination: locked ? "SETTLE" : "BILL",
      recipientIds: bill.members.filter((member) => member.role === "PESERTA").map((member) => member.userId),
      excludeUserId: userId,
    });
    return updated;
  });
}

export async function updateBillCharges(
  userId: string,
  input: UpdateBillChargesInput,
): Promise<{ taxPercent: string; servicePercent: string }> {
  return prisma.$transaction(async (tx) => {
    await requireHost(input.billId, userId, tx);
    await lockBillRow(tx, input.billId);
    const before = await loadBillOrThrow(tx, input.billId);
    if (before.locked) {
      throw conflict("Buka kunci pilihan terlebih dahulu sebelum mengubah pajak atau layanan.");
    }
    if (before.chargeMode === "PER_ITEM") {
      throw conflict("Tagihan ini memakai pajak per makanan/minuman. Ubah pajak langsung pada masing-masing item.");
    }

    const taxPercent = input.taxPercent.toFixed(2);
    const servicePercent = input.servicePercent.toFixed(2);

    if (before.taxPercent.toFixed(2) === taxPercent && before.servicePercent.toFixed(2) === servicePercent) {
      return { taxPercent, servicePercent };
    }

    await tx.bill.update({
      where: { id: input.billId },
      data: { taxPercent, servicePercent },
    });

    await resetChangedPaymentStatuses(tx, input.billId, before);

    const actorName = before.members.find((member) => member.userId === userId)?.user.name ?? "Host";
    await createNotifications(tx, {
      billId: input.billId,
      message: `${actorName} memperbarui pajak (${Number(taxPercent)}%) dan layanan (${Number(servicePercent)}%).`,
      recipientIds: before.members.filter((member) => member.role === "PESERTA").map((member) => member.userId),
      excludeUserId: userId,
    });

    return { taxPercent, servicePercent };
  });
}

export async function deleteBill(billId: string, userId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await requireHost(billId, userId, tx);
    await lockBillRow(tx, billId);
    await tx.bill.delete({ where: { id: billId } });
  });
}
