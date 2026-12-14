import "server-only";
import { z } from "zod";

/**
 * Validasi variabel lingkungan sisi server. Hanya nama variabel yang dilaporkan
 * saat gagal; nilainya tidak pernah dicetak.
 */

const postgresUrl = z.string().trim().regex(/^postgres(ql)?:\/\//, "harus berupa URL PostgreSQL");

const databaseSchema = z.object({
  DATABASE_URL: postgresUrl,
});

const supabaseSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().trim().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().min(1).optional(),
}).refine(
  (env) => env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { message: "wajib diisi", path: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] },
);

export class EnvError extends Error {
  constructor(problems: string[]) {
    super(`Variabel lingkungan tidak valid: ${problems.join("; ")}. Lihat .env.example.`);
    this.name = "EnvError";
  }
}

function parse<T extends z.ZodType>(schema: T): z.output<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new EnvError(result.error.issues.map((issue) => `${issue.path.join(".") || "env"} ${issue.message}`));
  }
  return result.data;
}

let database: z.output<typeof databaseSchema> | undefined;
let supabase: { url: string; key: string } | undefined;

/** Koneksi aplikasi ke PostgreSQL (lewat pooler Supabase). */
export function databaseEnv() {
  database ??= parse(databaseSchema);
  return database;
}

/** URL dan kunci publik Supabase untuk Auth. */
export function supabaseEnv() {
  if (!supabase) {
    const env = parse(supabaseSchema);
    supabase = {
      url: env.NEXT_PUBLIC_SUPABASE_URL,
      key: (env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    };
  }
  return supabase;
}

/** Dipanggil saat server mulai (src/instrumentation.ts) agar konfigurasi yang kurang gagal cepat. */
export function validateServerEnv() {
  const problems: string[] = [];
  for (const check of [databaseEnv, supabaseEnv]) {
    try { check(); } catch (error) {
      if (error instanceof EnvError) problems.push(error.message);
      else throw error;
    }
  }
  if (problems.length) throw new Error(problems.join("\n"));
}
