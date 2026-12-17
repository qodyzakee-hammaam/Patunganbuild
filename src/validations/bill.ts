import { z } from "zod";
import { limits } from "../domain/bill";
import { idSchema } from "./common";

export const percentSchema = z.coerce.number({ message: "Persentase harus berupa angka." })
  .min(0, "Persentase minimal 0.")
  .max(limits.percent, `Persentase maksimal ${limits.percent}.`)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Persentase maksimal dua angka desimal.");

export const chargeModeSchema = z.enum(["BILL", "PER_ITEM"], {
  message: "Pilih mode pajak tagihan yang valid.",
});

const billDate = z.iso.date({ message: "Tanggal harus berformat YYYY-MM-DD." });

export const createBillSchema = z.object({
  title: z.string({ message: "Judul wajib diisi." }).trim().min(1, "Judul wajib diisi.").max(72, "Judul maksimal 72 karakter."),
  date: billDate,
  chargeMode: chargeModeSchema.default("BILL"),
  taxPercent: percentSchema.default(0),
  servicePercent: percentSchema.default(0),
});
export type CreateBillInput = z.output<typeof createBillSchema>;

export const billIdSchema = z.object({ billId: idSchema });

export const setBillLockSchema = z.object({
  billId: idSchema,
  locked: z.boolean({ message: "Status kunci tidak valid." }),
});

export const updateBillChargesSchema = z.object({
  billId: idSchema,
  taxPercent: percentSchema,
  servicePercent: percentSchema,
});
export type UpdateBillChargesInput = z.output<typeof updateBillChargesSchema>;
