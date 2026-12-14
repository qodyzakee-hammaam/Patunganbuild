import "server-only";
import type { NotificationDestination as PrismaDestination } from "../../generated/prisma/client";
import { prisma, type Tx } from "../../lib/prisma";
import type { NotificationDto } from "../../types/bill";

type CreateNotificationInput = {
  billId: string;
  message: string;
  destination?: PrismaDestination;
  recipientIds: string[];
  excludeUserId?: string;
};

/**
 * Menyimpan notifikasi per penerima di dalam transaksi yang sama dengan mutasi tagihan.
 * Pelaku aksi (`excludeUserId`) selalu dikecualikan agar tidak mendapat notifikasi atas aksinya sendiri.
 */
export async function createNotifications(tx: Tx, input: CreateNotificationInput): Promise<void> {
  const uniqueRecipients = [...new Set(input.recipientIds)].filter((id) => id !== input.excludeUserId);
  if (!uniqueRecipients.length) return;

  const message = input.message.trim().slice(0, 240);
  if (!message) return;

  await tx.notification.createMany({
    data: uniqueRecipients.map((recipientId) => ({
      billId: input.billId,
      recipientId,
      message,
      destination: input.destination ?? "BILL",
    })),
  });
}

export async function listNotificationsForUser(userId: string, limit = 30): Promise<NotificationDto[]> {
  const rows = await prisma.notification.findMany({
    where: { recipientId: userId },
    include: { bill: { select: { title: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });

  return rows.map((row) => ({
    id: row.id,
    billId: row.billId,
    billTitle: row.bill.title,
    message: row.message,
    destination: row.destination === "SETTLE" ? "settle" : "bill",
    read: row.readAt !== null,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Menandai notifikasi milik `userId` sebagai dibaca. Notifikasi milik orang lain diabaikan. */
export async function markNotificationsRead(userId: string, ids: string[]): Promise<{ updatedCount: number }> {
  if (!ids.length) return { updatedCount: 0 };

  const result = await prisma.notification.updateMany({
    where: {
      recipientId: userId,
      id: { in: ids },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  return { updatedCount: result.count };
}
