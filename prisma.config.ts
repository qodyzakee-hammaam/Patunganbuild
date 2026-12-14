import { loadEnvConfig } from "@next/env";
import { defineConfig } from "prisma/config";

// Muat .env.local / .env dengan aturan yang sama seperti Next.js.
loadEnvConfig(process.cwd());

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // CLI (migrate, db execute) memakai koneksi langsung/session pooler.
    // Aplikasi memakai DATABASE_URL (transaction pooler) lewat src/lib/prisma.ts.
    // Nilai kosong diperbolehkan agar `prisma generate`/`validate` tetap jalan tanpa basis data.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
