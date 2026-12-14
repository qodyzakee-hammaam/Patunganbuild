import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { assertLocalTestDatabase, cleanupTestDatabase, createAuthUser } from "./helpers";

assertLocalTestDatabase();

const { prisma } = await import("../../src/lib/prisma");
const { createBill } = await import("../../src/server/services/bill.service");
const { createItem } = await import("../../src/server/services/item.service");
const { joinBillByCode } = await import("../../src/server/services/member.service");

async function asRole<T>(
  role: "anon" | "authenticated",
  userId: string | null,
  run: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>,
) {
  return prisma.$transaction(async (tx) => {
    if (role === "anon") {
      await tx.$executeRawUnsafe("SET LOCAL ROLE anon");
    } else {
      await tx.$executeRawUnsafe("SET LOCAL ROLE authenticated");
    }
    if (userId) {
      await tx.$executeRaw`SELECT set_config('request.jwt.claim.sub', ${userId}, true)`;
    } else {
      await tx.$executeRaw`SELECT set_config('request.jwt.claim.sub', '', true)`;
    }
    return run(tx);
  });
}

describe("Row Level Security policies", () => {
  beforeEach(async () => {
    await cleanupTestDatabase(prisma);
  });

  afterAll(async () => {
    await cleanupTestDatabase(prisma);
    await prisma.$disconnect();
  });

  it("blocks anon from reading or writing any application table", async () => {
    const host = await createAuthUser(prisma, "Raka");
    await createBill(host.id, {
      title: "Tagihan Rahasia",
      date: "2026-12-15",
      taxPercent: 0,
      servicePercent: 0,
    });

    await expect(asRole("anon", null, (tx) => tx.$queryRaw`SELECT id FROM public.bills`)).rejects.toThrow();
    await expect(asRole("anon", null, (tx) => tx.$queryRaw`SELECT id FROM public.profiles`)).rejects.toThrow();
    await expect(
      asRole("anon", null, (tx) => tx.$queryRaw`SELECT id FROM public._prisma_migrations`),
    ).rejects.toThrow();
  });

  it("isolates bills across authenticated users and restricts bill_members visibility", async () => {
    const hostA = await createAuthUser(prisma, "HostA");
    const pesertaA1 = await createAuthUser(prisma, "PesertaA1");
    const pesertaA2 = await createAuthUser(prisma, "PesertaA2");
    const hostB = await createAuthUser(prisma, "HostB");

    const billA = await createBill(hostA.id, {
      title: "Tagihan A",
      date: "2026-12-15",
      taxPercent: 10,
      servicePercent: 0,
    });
    await joinBillByCode(pesertaA1.id, billA.inviteCode);
    await joinBillByCode(pesertaA2.id, billA.inviteCode);
    await createItem(hostA.id, {
      billId: billA.id,
      name: "Menu A",
      price: 20_000,
      qty: 1,
      eaterIds: [pesertaA1.id],
    });

    const billB = await createBill(hostB.id, {
      title: "Tagihan B",
      date: "2026-12-15",
      taxPercent: 0,
      servicePercent: 0,
    });
    const pesertaB = await createAuthUser(prisma, "PesertaB");
    await joinBillByCode(pesertaB.id, billB.inviteCode);
    await createItem(hostB.id, {
      billId: billB.id,
      name: "Menu B",
      price: 50_000,
      qty: 1,
      eaterIds: [hostB.id],
    });

    // Peserta A1 sees only Bill A, its items, its eaters, co-member profiles, and ONLY own bill_members row
    const a1Bills = await asRole("authenticated", pesertaA1.id, (tx) =>
      tx.$queryRaw<{ id: string }[]>`SELECT id FROM public.bills`,
    );
    expect(a1Bills.map((r) => r.id)).toEqual([billA.id]);

    const a1Items = await asRole("authenticated", pesertaA1.id, (tx) =>
      tx.$queryRaw<{ name: string }[]>`SELECT name FROM public.items`,
    );
    expect(a1Items.map((r) => r.name)).toEqual(["Menu A"]);

    const a1Members = await asRole("authenticated", pesertaA1.id, (tx) =>
      tx.$queryRaw<{ user_id: string }[]>`SELECT user_id FROM public.bill_members`,
    );
    expect(a1Members.map((r) => r.user_id)).toEqual([pesertaA1.id]);

    const a1Profiles = await asRole("authenticated", pesertaA1.id, (tx) =>
      tx.$queryRaw<{ id: string }[]>`SELECT id FROM public.profiles`,
    );
    expect(new Set(a1Profiles.map((r) => r.id))).toEqual(new Set([hostA.id, pesertaA1.id, pesertaA2.id]));

    // Host A sees all 3 bill_members rows of Bill A, but none of Bill B
    const hostAMembers = await asRole("authenticated", hostA.id, (tx) =>
      tx.$queryRaw<{ user_id: string }[]>`SELECT user_id FROM public.bill_members`,
    );
    expect(new Set(hostAMembers.map((r) => r.user_id))).toEqual(new Set([hostA.id, pesertaA1.id, pesertaA2.id]));

    // Notifications RLS: Peserta A1 sees only own notifications, never Host B's or Host A's
    const a1Notifications = await asRole("authenticated", pesertaA1.id, (tx) =>
      tx.$queryRaw<{ recipient_id: string }[]>`SELECT recipient_id FROM public.notifications`,
    );
    expect(a1Notifications.length).toBeGreaterThan(0);
    expect(a1Notifications.every((row) => row.recipient_id === pesertaA1.id)).toBe(true);

    const bNotifications = await asRole("authenticated", hostB.id, (tx) =>
      tx.$queryRaw<{ recipient_id: string }[]>`SELECT recipient_id FROM public.notifications`,
    );
    expect(bNotifications.length).toBeGreaterThan(0);
    expect(bNotifications.every((row) => row.recipient_id === hostB.id)).toBe(true);

    // Authenticated client cannot write directly to notifications
    await expect(
      asRole("authenticated", pesertaA1.id, (tx) =>
        tx.$executeRaw`UPDATE public.notifications SET read_at = now() WHERE recipient_id = ${pesertaA1.id}::uuid`,
      ),
    ).rejects.toThrow();
  });

  it("forbids authenticated clients from mutating payment status or items directly", async () => {
    const host = await createAuthUser(prisma, "Raka");
    const peserta = await createAuthUser(prisma, "Nadia");
    const bill = await createBill(host.id, {
      title: "Tagihan Uji Tulis",
      date: "2026-12-15",
      taxPercent: 0,
      servicePercent: 0,
    });
    await joinBillByCode(peserta.id, bill.inviteCode);
    const item = await createItem(host.id, {
      billId: bill.id,
      name: "Mie",
      price: 20_000,
      qty: 1,
      eaterIds: [peserta.id],
    });

    // Peserta cannot set status = LUNAS via client SQL
    await expect(
      asRole("authenticated", peserta.id, (tx) =>
        tx.$executeRaw`UPDATE public.bill_members SET status = 'LUNAS' WHERE bill_id = ${bill.id}::uuid AND user_id = ${peserta.id}::uuid`,
      ),
    ).rejects.toThrow();

    // Peserta cannot delete items via client SQL
    await expect(
      asRole("authenticated", peserta.id, (tx) =>
        tx.$executeRaw`DELETE FROM public.items WHERE id = ${item.id}::uuid`,
      ),
    ).rejects.toThrow();

    // Even Host cannot bypass Server Actions to write directly through authenticated role
    await expect(
      asRole("authenticated", host.id, (tx) =>
        tx.$executeRaw`UPDATE public.bills SET locked = true WHERE id = ${bill.id}::uuid`,
      ),
    ).rejects.toThrow();
  });
});
