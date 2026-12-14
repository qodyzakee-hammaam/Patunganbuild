import { z } from "zod";

export const idSchema = z.uuid({ message: "ID tidak valid." });

export const inviteCodeSchema = z.string({ message: "Kode undangan wajib diisi." })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,12}$/, "Kode undangan terdiri dari 6–12 huruf atau angka.");

/** Mengubah galat Zod menjadi peta field → pesan, aman untuk dikirim ke klien. */
export function fieldErrors(error: z.ZodError) {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (result[key] ??= []).push(issue.message);
  }
  return result;
}
