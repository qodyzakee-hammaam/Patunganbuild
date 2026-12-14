import { z } from "zod";
import { inviteCodeSchema } from "./common";

const optionalInvite = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  inviteCodeSchema.optional(),
);

export const loginSchema = z.object({
  email: z.email({ message: "Masukkan alamat email yang valid." }).trim().toLowerCase(),
  password: z.string({ message: "Kata sandi wajib diisi." }).min(6, "Kata sandi minimal 6 karakter."),
  inviteCode: optionalInvite,
});
export type LoginInput = z.output<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string({ message: "Nama lengkap wajib diisi." }).trim().min(1, "Nama lengkap wajib diisi.").max(80, "Nama maksimal 80 karakter."),
  email: z.email({ message: "Masukkan alamat email yang valid." }).trim().toLowerCase(),
  password: z.string({ message: "Kata sandi wajib diisi." }).min(8, "Kata sandi minimal 8 karakter.").max(128, "Kata sandi terlalu panjang."),
  inviteCode: optionalInvite,
});
export type RegisterInput = z.output<typeof registerSchema>;
