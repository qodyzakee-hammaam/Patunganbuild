import { loadEnvConfig } from "@next/env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

loadEnvConfig(process.cwd());

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL atau DATABASE_URL wajib diisi sebelum menjalankan seed.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const users = {
  raka: { id: "11111111-1111-4111-8111-111111111111", name: "Raka", email: "raka@patungan.example" },
  nadia: { id: "22222222-2222-4222-8222-222222222222", name: "Nadia", email: "nadia@patungan.example" },
  dimas: { id: "33333333-3333-4333-8333-333333333333", name: "Dimas", email: "dimas@patungan.example" },
} as const;

const billId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const items = [
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
    name: "Ayam bakar",
    price: 48_000,
    qty: 2,
    eaters: [users.raka.id, users.nadia.id],
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
    name: "Es teh",
    price: 18_000,
    qty: 2,
    eaters: [users.nadia.id, users.dimas.id],
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3",
    name: "Tahu cabai garam",
    price: 36_000,
    qty: 1,
    eaters: [users.raka.id, users.nadia.id, users.dimas.id],
  },
] as const;

async function ensureAuthUsers() {
  for (const user of Object.values(users)) {
    const metadata = JSON.stringify({ full_name: user.name });
    await prisma.$executeRaw`
      INSERT INTO auth.users (id, email, raw_user_meta_data)
      VALUES (${user.id}::uuid, ${user.email}, ${metadata}::jsonb)
      ON CONFLICT (id) DO NOTHING
    `;
    await prisma.profile.upsert({
      where: { id: user.id },
      update: { name: user.name, email: user.email },
      create: { id: user.id, name: user.name, email: user.email },
    });
  }
}

async function main() {
  await ensureAuthUsers();

  await prisma.bill.upsert({
    where: { id: billId },
    update: {
      title: "Makan bareng di Senopati",
      billDate: new Date("2026-12-14T00:00:00.000Z"),
      taxPercent: "10.00",
      servicePercent: "5.00",
      inviteCode: "MEJA08",
      locked: false,
    },
    create: {
      id: billId,
      title: "Makan bareng di Senopati",
      billDate: new Date("2026-12-14T00:00:00.000Z"),
      taxPercent: "10.00",
      servicePercent: "5.00",
      hostId: users.raka.id,
      inviteCode: "MEJA08",
      locked: false,
    },
  });

  const memberships = [
    { userId: users.raka.id, role: "HOST" as const },
    { userId: users.nadia.id, role: "PESERTA" as const },
    { userId: users.dimas.id, role: "PESERTA" as const },
  ];

  for (const member of memberships) {
    await prisma.billMember.upsert({
      where: { billId_userId: { billId, userId: member.userId } },
      update: { role: member.role },
      create: { billId, userId: member.userId, role: member.role, status: "BELUM" },
    });
  }

  for (const item of items) {
    await prisma.item.upsert({
      where: { id: item.id },
      update: { name: item.name, price: item.price, qty: item.qty },
      create: { id: item.id, billId, name: item.name, price: item.price, qty: item.qty },
    });
    await prisma.itemEater.deleteMany({ where: { itemId: item.id } });
    await prisma.itemEater.createMany({
      data: item.eaters.map((userId) => ({ itemId: item.id, userId })),
    });
  }

  console.log("Seed selesai: 3 profil, 1 tagihan (MEJA08), 3 item.");
}

main()
  .catch((error) => {
    console.error("Seed gagal:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
