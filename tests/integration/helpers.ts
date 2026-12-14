import { randomUUID } from "node:crypto";

/**
 * Pengaman agar pengujian integrasi hanya berjalan pada basis data lokal
 * dan tidak pernah menyentuh Supabase cloud.
 */
export function assertLocalTestDatabase() {
  const url = process.env.TEST_DATABASE_URL ?? "";
  if (!url) {
    throw new Error("TEST_DATABASE_URL wajib diisi untuk menjalankan pengujian integrasi.");
  }
  const parsed = new URL(url);
  if (parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
    throw new Error(`TEST_DATABASE_URL harus mengarah ke localhost/127.0.0.1, bukan ${parsed.hostname}.`);
  }
  process.env.DATABASE_URL = url;
  return url;
}

export async function createAuthUser(
  prisma: typeof import("../../src/lib/prisma").prisma,
  name: string,
  emailPrefix = name.toLowerCase(),
) {
  const id = randomUUID();
  const email = `${emailPrefix}-${id.slice(0, 8)}@patungan.test`;
  const metadata = JSON.stringify({ full_name: name });
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, raw_user_meta_data)
    VALUES (${id}::uuid, ${email}, ${metadata}::jsonb)
  `;
  return { id, name, email };
}

export async function cleanupTestDatabase(prisma: typeof import("../../src/lib/prisma").prisma) {
  await prisma.$executeRaw`TRUNCATE TABLE public.notifications, public.item_eaters, public.items, public.bill_members, public.bills, public.profiles, auth.users CASCADE`;
}
