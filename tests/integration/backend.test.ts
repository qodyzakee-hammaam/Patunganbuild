import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { assertLocalTestDatabase, cleanupTestDatabase, createAuthUser } from "./helpers";

assertLocalTestDatabase();

const { prisma } = await import("../../src/lib/prisma");
const { AppError } = await import("../../src/server/errors");
const { createBill, deleteBill, getBillDetail, listBillsForUser, setBillLock, updateBillCharges } = await import(
  "../../src/server/services/bill.service"
);
const { createItem, deleteItem, setItemEater, updateItem } = await import("../../src/server/services/item.service");
const { getInvitationPreview, joinBillByCode, removeMember } = await import("../../src/server/services/member.service");
const { listNotificationsForUser, markNotificationsRead } = await import("../../src/server/services/notification.service");
const { completeOnboarding, ensureProfile, getProfileStats, updateProfile } = await import(
  "../../src/server/services/profile.service"
);
const { claimPayment, confirmPayment, resetPayment } = await import("../../src/server/services/payment.service");

async function expectAppError(promise: Promise<unknown>, code: string) {
  try {
    await promise;
    expect.unreachable(`Expected AppError(${code}) but resolved`);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as InstanceType<typeof AppError>).code).toBe(code);
  }
}

describe("backend services and policies", () => {
  beforeEach(async () => {
    await cleanupTestDatabase(prisma);
  });

  afterAll(async () => {
    await cleanupTestDatabase(prisma);
    await prisma.$disconnect();
  });

  it("creates profile automatically via auth.users trigger", async () => {
    const user = await createAuthUser(prisma, "Raka");
    const profile = await prisma.profile.findUnique({ where: { id: user.id } });
    expect(profile).not.toBeNull();
    expect(profile?.name).toBe("Raka");
    expect(profile?.email).toBe(user.email);
  });

  it("runs complete Host and Peserta workflow end-to-end", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const nadia = await createAuthUser(prisma, "Nadia");
    const dimas = await createAuthUser(prisma, "Dimas");

    // 1. Host creates bill → automatically becomes HOST member
    const created = await createBill(host.id, {
      title: "Makan bareng di Senopati",
      date: "2026-12-14",
      taxPercent: 10,
      servicePercent: 5,
    });
    expect(created.inviteCode).toMatch(/^[A-Z0-9]{6,12}$/);

    // 2. Peserta joins via invite code (and duplicate join is idempotent)
    const joinedNadia = await joinBillByCode(nadia.id, created.inviteCode);
    expect(joinedNadia).toEqual({ billId: created.id, alreadyMember: false });
    const joinedAgain = await joinBillByCode(nadia.id, created.inviteCode);
    expect(joinedAgain).toEqual({ billId: created.id, alreadyMember: true });
    await joinBillByCode(dimas.id, created.inviteCode);

    // 3. Host adds items, Peserta chooses own item
    const ayam = await createItem(host.id, {
      billId: created.id,
      name: "Ayam bakar",
      price: 48_000,
      qty: 2,
      eaterIds: [host.id, nadia.id],
    });
    const teh = await createItem(host.id, {
      billId: created.id,
      name: "Es teh",
      price: 18_000,
      qty: 2,
      eaterIds: [dimas.id],
    });
    await setItemEater(nadia.id, { billId: created.id, itemId: teh.id, included: true });

    // 4. Cannot claim payment before lock
    await expectAppError(claimPayment(created.id, nadia.id), "CONFLICT");

    // 5. Host locks bill
    const locked = await setBillLock(created.id, host.id, true);
    expect(locked.locked).toBe(true);

    // 6. Locked bill rejects item edits and new joins
    await expectAppError(
      setItemEater(nadia.id, { billId: created.id, itemId: ayam.id, included: false }),
      "CONFLICT",
    );
    const latecomer = await createAuthUser(prisma, "Budi");
    await expectAppError(joinBillByCode(latecomer.id, created.inviteCode), "CONFLICT");

    // 7. Nadia claims payment → MENUNGGU, Host confirms → LUNAS
    const claimed = await claimPayment(created.id, nadia.id);
    expect(claimed.status).toBe("MENUNGGU");
    const confirmed = await confirmPayment(created.id, host.id, nadia.id);
    expect(confirmed.status).toBe("LUNAS");

    // 8. Detail DTO reflects summary, transfers, and viewer role
    const detail = await getBillDetail(created.id, nadia.id);
    expect(detail.viewerRole).toBe("PESERTA");
    expect(detail.viewerStatus).toBe("LUNAS");
    expect(detail.summary.subtotal).toBe(132_000);
    expect(detail.summary.total).toBe(151_800);
    expect(detail.transfers.length).toBe(2);

    const list = await listBillsForUser(host.id);
    expect(list).toHaveLength(1);
    expect(list[0].role).toBe("HOST");
    expect(list[0].total).toBe(151_800);
  });

  it("enforces role policies and hides bills from non-members (PRD section 10)", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const peserta = await createAuthUser(prisma, "Nadia");
    const otherPeserta = await createAuthUser(prisma, "Dimas");
    const outsider = await createAuthUser(prisma, "OrangLuar");

    const { id: billId, inviteCode } = await createBill(host.id, {
      title: "Ngopi sore",
      date: "2026-12-15",
      taxPercent: 0,
      servicePercent: 0,
    });
    await joinBillByCode(peserta.id, inviteCode);
    await joinBillByCode(otherPeserta.id, inviteCode);

    const item = await createItem(host.id, {
      billId,
      name: "Kopi susu",
      price: 25_000,
      qty: 1,
      eaterIds: [peserta.id],
    });

    // Peserta cannot add, update, or delete items → 403 FORBIDDEN
    await expectAppError(
      createItem(peserta.id, { billId, name: "Roti", price: 15_000, qty: 1, eaterIds: [] }),
      "FORBIDDEN",
    );
    await expectAppError(
      updateItem(peserta.id, { billId, itemId: item.id, name: "Kopi", price: 10_000, qty: 1, eaterIds: [peserta.id] }),
      "FORBIDDEN",
    );
    await expectAppError(deleteItem(peserta.id, billId, item.id), "FORBIDDEN");

    // Peserta cannot choose item for another member → 403 FORBIDDEN
    await expectAppError(
      setItemEater(peserta.id, { billId, itemId: item.id, targetUserId: otherPeserta.id, included: true }),
      "FORBIDDEN",
    );

    // Peserta cannot lock or delete bill → 403 FORBIDDEN
    await expectAppError(setBillLock(billId, peserta.id, true), "FORBIDDEN");
    await expectAppError(deleteBill(billId, peserta.id), "FORBIDDEN");
    await expectAppError(removeMember(billId, peserta.id, otherPeserta.id), "FORBIDDEN");

    // Lock bill & claim payment, then verify Peserta cannot confirm payment (LUNAS) → 403 FORBIDDEN
    await setBillLock(billId, host.id, true);
    await claimPayment(billId, peserta.id);
    await expectAppError(confirmPayment(billId, peserta.id, peserta.id), "FORBIDDEN");
    await expectAppError(confirmPayment(billId, otherPeserta.id, peserta.id), "FORBIDDEN");
    await expectAppError(resetPayment(billId, peserta.id, peserta.id), "FORBIDDEN");

    // Non-member receives 404 NOT_FOUND on every bill endpoint (no existence leak)
    await expectAppError(getBillDetail(billId, outsider.id), "NOT_FOUND");
    await expectAppError(deleteItem(outsider.id, billId, item.id), "NOT_FOUND");
    await expectAppError(claimPayment(billId, outsider.id), "NOT_FOUND");
    await expectAppError(confirmPayment(billId, outsider.id, peserta.id), "NOT_FOUND");
  });

  it("resets payment status only for affected members when Host changes item price after claim", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const nadia = await createAuthUser(prisma, "Nadia");
    const dimas = await createAuthUser(prisma, "Dimas");

    const { id: billId, inviteCode } = await createBill(host.id, {
      title: "Makan siang",
      date: "2026-12-15",
      taxPercent: 0,
      servicePercent: 0,
    });
    await joinBillByCode(nadia.id, inviteCode);
    await joinBillByCode(dimas.id, inviteCode);

    const nadiaItem = await createItem(host.id, {
      billId,
      name: "Soto",
      price: 30_000,
      qty: 1,
      eaterIds: [nadia.id],
    });
    await createItem(host.id, {
      billId,
      name: "Bakso",
      price: 25_000,
      qty: 1,
      eaterIds: [dimas.id],
    });

    await setBillLock(billId, host.id, true);
    await claimPayment(billId, nadia.id);
    await claimPayment(billId, dimas.id);
    await confirmPayment(billId, host.id, dimas.id);

    // Host unlocks and changes Nadia's item price → Nadia resets to BELUM, Dimas stays LUNAS
    await setBillLock(billId, host.id, false);
    await updateItem(host.id, {
      billId,
      itemId: nadiaItem.id,
      name: "Soto",
      price: 35_000,
      qty: 1,
      eaterIds: [nadia.id],
    });

    const detail = await getBillDetail(billId, host.id);
    expect(detail.members.find((m) => m.id === nadia.id)?.status).toBe("BELUM");
    expect(detail.members.find((m) => m.id === dimas.id)?.status).toBe("LUNAS");
  });

  it("rejects locking when an item has no eaters", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const { id: billId } = await createBill(host.id, {
      title: "Kosong",
      date: "2026-12-15",
      taxPercent: 0,
      servicePercent: 0,
    });

    await expectAppError(setBillLock(billId, host.id, true), "CONFLICT");
    await createItem(host.id, { billId, name: "Kerupuk", price: 5_000, qty: 1, eaterIds: [] });
    await expectAppError(setBillLock(billId, host.id, true), "CONFLICT");
  });

  it("returns minimal invitation preview without leaking items and ensures profile idempotently", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const guest = await createAuthUser(prisma, "Nadia");

    const ensured = await ensureProfile({ id: host.id, email: host.email, name: "Nama Baru" });
    expect(ensured.name).toBe("Raka");

    const { id: billId, inviteCode } = await createBill(host.id, {
      title: "Makan malam",
      date: "2026-12-15",
      taxPercent: 10,
      servicePercent: 5,
    });

    const beforeJoin = await getInvitationPreview(inviteCode, guest.id);
    expect(beforeJoin).toEqual({
      billId,
      title: "Makan malam",
      date: "2026-12-15",
      hostName: "Raka",
      memberCount: 1,
      locked: false,
      alreadyMember: false,
    });

    await joinBillByCode(guest.id, inviteCode);
    const afterJoin = await getInvitationPreview(inviteCode, guest.id);
    expect(afterJoin?.alreadyMember).toBe(true);
    expect(afterJoin?.memberCount).toBe(2);

    const unknown = await getInvitationPreview("ZZZZZZ", guest.id);
    expect(unknown).toBeNull();
  });

  it("sends notifications only to the opposite party (never the actor) and scopes mark-as-read", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const nadia = await createAuthUser(prisma, "Nadia");

    const { id: billId, inviteCode } = await createBill(host.id, {
      title: "Makan siang",
      date: "2026-12-15",
      taxPercent: 0,
      servicePercent: 0,
    });
    expect(await listNotificationsForUser(host.id)).toHaveLength(0);

    // Peserta bergabung → hanya Host yang menerima notifikasi
    await joinBillByCode(nadia.id, inviteCode);
    expect((await listNotificationsForUser(host.id)).map((n) => n.message)).toEqual([
      "Nadia bergabung sebagai peserta.",
    ]);
    expect(await listNotificationsForUser(nadia.id)).toHaveLength(0);

    // Host menambah item → hanya Peserta yang menerima notifikasi
    const item = await createItem(host.id, {
      billId,
      name: "Nasi goreng",
      price: 30_000,
      qty: 1,
      eaterIds: [],
    });
    expect(await listNotificationsForUser(host.id)).toHaveLength(1);
    expect((await listNotificationsForUser(nadia.id)).map((n) => n.message)).toEqual([
      "Raka menambahkan item “Nasi goreng”.",
    ]);

    // Peserta memilih item → hanya Host yang menerima notifikasi
    await setItemEater(nadia.id, { billId, itemId: item.id, included: true });
    expect((await listNotificationsForUser(host.id))[0].message).toBe("Nadia memilih item “Nasi goreng”.");
    expect(await listNotificationsForUser(nadia.id)).toHaveLength(1);

    // Host mengunci pilihan → hanya Peserta yang menerima notifikasi
    await setBillLock(billId, host.id, true);
    expect(await listNotificationsForUser(host.id)).toHaveLength(2);
    expect((await listNotificationsForUser(nadia.id))[0]).toMatchObject({
      message: "Raka mengunci pilihan item.",
      destination: "settle",
    });

    // Peserta menandai bayar → hanya Host yang menerima notifikasi
    await claimPayment(billId, nadia.id);
    const hostAfterClaim = await listNotificationsForUser(host.id);
    expect(hostAfterClaim).toHaveLength(3);
    expect(hostAfterClaim[0]).toMatchObject({
      message: "Nadia menandai pembayarannya sudah dikirim.",
      destination: "settle",
      read: false,
    });
    expect(await listNotificationsForUser(nadia.id)).toHaveLength(2);

    // Host mengonfirmasi pembayaran → hanya Peserta yang menerima notifikasi
    await confirmPayment(billId, host.id, nadia.id);
    expect(await listNotificationsForUser(host.id)).toHaveLength(3);
    const nadiaAfterConfirm = await listNotificationsForUser(nadia.id);
    expect(nadiaAfterConfirm).toHaveLength(3);
    expect(nadiaAfterConfirm[0]).toMatchObject({
      message: "Raka mengonfirmasi pembayaran Nadia.",
      destination: "settle",
    });

    // Nadia tidak dapat menandai notifikasi milik Host sebagai dibaca
    const wrongMark = await markNotificationsRead(nadia.id, [hostAfterClaim[0].id]);
    expect(wrongMark.updatedCount).toBe(0);

    // Host menandai notifikasinya sendiri sebagai dibaca
    const rightMark = await markNotificationsRead(host.id, [hostAfterClaim[0].id]);
    expect(rightMark.updatedCount).toBe(1);
    expect((await listNotificationsForUser(host.id))[0].read).toBe(true);
  });

  it("supports name-only onboarding, profile appearance updates, and bill stats", async () => {
    const user = await createAuthUser(prisma, "Pengguna Google");
    const initial = await ensureProfile({ id: user.id, email: user.email });
    expect(initial.onboarded).toBe(false);
    expect(initial.avatarColor).toBe("terracotta");

    const onboarded = await completeOnboarding(user.id, "Raka Pratama");
    expect(onboarded.name).toBe("Raka Pratama");
    expect(onboarded.onboarded).toBe(true);

    const updated = await updateProfile(user.id, { name: "Raka", avatarColor: "forest" });
    expect(updated.name).toBe("Raka");
    expect(updated.avatarColor).toBe("forest");

    await createBill(user.id, {
      title: "Kopi pagi",
      date: "2026-12-17",
      taxPercent: 0,
      servicePercent: 0,
    });
    const stats = await getProfileStats(user.id);
    expect(stats).toEqual({ totalBills: 1, hostedBills: 1, joinedBills: 0 });
  });

  it("allows Host to update tax/service inside a bill (not Peserta), resets affected payments, and deletes bill", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const nadia = await createAuthUser(prisma, "Nadia");

    const { id: billId, inviteCode } = await createBill(host.id, {
      title: "Makan sore",
      date: "2026-12-17",
      taxPercent: 0,
      servicePercent: 0,
    });
    await joinBillByCode(nadia.id, inviteCode);
    await createItem(host.id, {
      billId,
      name: "Mie ayam",
      price: 20_000,
      qty: 1,
      eaterIds: [nadia.id],
    });

    // Peserta cannot update tax/service
    await expectAppError(
      updateBillCharges(nadia.id, { billId, taxPercent: 10, servicePercent: 5 }),
      "FORBIDDEN",
    );

    // Lock + claim → cannot update charges while locked
    await setBillLock(billId, host.id, true);
    await claimPayment(billId, nadia.id);
    await expectAppError(
      updateBillCharges(host.id, { billId, taxPercent: 10, servicePercent: 5 }),
      "CONFLICT",
    );

    // Unlock → Host updates tax/service → Nadia's total updates and status resets to BELUM
    await setBillLock(billId, host.id, false);
    await updateBillCharges(host.id, { billId, taxPercent: 10, servicePercent: 5 });

    const detail = await getBillDetail(billId, host.id);
    expect(detail.taxBp).toBe(1000);
    expect(detail.serviceBp).toBe(500);
    expect(detail.summary.total).toBe(23_000);
    expect(detail.members.find((m) => m.id === nadia.id)?.status).toBe("BELUM");

    // Host deletes bill → no longer accessible
    await deleteBill(billId, host.id);
    await expectAppError(getBillDetail(billId, host.id), "NOT_FOUND");
    expect(await listBillsForUser(host.id)).toHaveLength(0);
  });

  it("supports PER_ITEM charge mode with distinct item tax/service rates", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const nadia = await createAuthUser(prisma, "Nadia");

    const { id: billId, inviteCode } = await createBill(host.id, {
      title: "Food court",
      date: "2026-12-17",
      chargeMode: "PER_ITEM",
      taxPercent: 10, // ignored in PER_ITEM mode
      servicePercent: 5,
    });
    await joinBillByCode(nadia.id, inviteCode);

    await createItem(host.id, {
      billId,
      name: "Steak",
      price: 100_000,
      qty: 1,
      taxPercent: 10,
      servicePercent: 5,
      eaterIds: [host.id],
    });
    await createItem(host.id, {
      billId,
      name: "Air mineral",
      price: 10_000,
      qty: 1,
      taxPercent: 0,
      servicePercent: 0,
      eaterIds: [nadia.id],
    });

    const detail = await getBillDetail(billId, host.id);
    expect(detail.chargeMode).toBe("PER_ITEM");
    expect(detail.taxBp).toBe(0);
    expect(detail.serviceBp).toBe(0);
    expect(detail.summary).toMatchObject({ subtotal: 110_000, tax: 10_000, service: 5_000, total: 125_000 });
    expect(detail.members.find((m) => m.id === host.id)?.total).toBe(115_000);
    expect(detail.members.find((m) => m.id === nadia.id)?.total).toBe(10_000);

    // Bill-level charge edit is rejected in PER_ITEM mode
    await expectAppError(
      updateBillCharges(host.id, { billId, taxPercent: 10, servicePercent: 0 }),
      "CONFLICT",
    );
  });
});
