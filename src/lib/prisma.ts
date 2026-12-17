import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { databaseEnv } from "./env";

/**
 * Satu PrismaClient per proses agar pool koneksi tidak habis.
 * Di mode dev, juga memeriksa apakah konstruktor `PrismaClient` berubah setelah
 * `prisma generate` + HMR sehingga instance lama tidak memakai skema usang.
 */
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaCtor?: typeof PrismaClient;
};

function createClient() {
  const adapter = new PrismaPg({ connectionString: databaseEnv().DATABASE_URL });
  return new PrismaClient({ adapter });
}

function getClient() {
  if (globalForPrisma.prisma && globalForPrisma.prismaCtor === PrismaClient) {
    return globalForPrisma.prisma;
  }
  if (globalForPrisma.prisma) {
    void globalForPrisma.prisma.$disconnect().catch(() => {});
  }
  const client = createClient();
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
    globalForPrisma.prismaCtor = PrismaClient;
  }
  return client;
}

export const prisma = getClient();

export type Db = PrismaClient;
export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
