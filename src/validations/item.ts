import { z } from "zod";
import { limits } from "../domain/bill";
import { percentSchema } from "./bill";
import { idSchema } from "./common";

const itemFields = z.object({
  name: z.string({ message: "Nama item wajib diisi." }).trim().min(1, "Nama item wajib diisi.").max(64, "Nama item maksimal 64 karakter."),
  price: z.coerce.number({ message: "Harga harus berupa angka." })
    .int("Harga harus bilangan bulat rupiah.")
    .min(1, "Harga minimal Rp 1.")
    .max(limits.price, "Harga melebihi batas."),
  qty: z.coerce.number({ message: "Jumlah harus berupa angka." })
    .int("Jumlah harus bilangan bulat.")
    .min(1, "Jumlah minimal 1.")
    .max(limits.qty, `Jumlah maksimal ${limits.qty}.`)
    .default(1),
  taxPercent: percentSchema.default(0),
  servicePercent: percentSchema.default(0),
  eaterIds: z.array(idSchema).max(limits.members, "Terlalu banyak anggota.")
    .default([])
    .transform((ids) => [...new Set(ids)]),
});

export const createItemSchema = itemFields.extend({ billId: idSchema });
export type CreateItemInput = z.output<typeof createItemSchema>;

export const updateItemSchema = itemFields.extend({ billId: idSchema, itemId: idSchema });
export type UpdateItemInput = z.output<typeof updateItemSchema>;

export const deleteItemSchema = z.object({ billId: idSchema, itemId: idSchema });

export const chooseItemSchema = z.object({
  billId: idSchema,
  itemId: idSchema,
  targetUserId: idSchema.optional(),
  included: z.boolean({ message: "Pilihan tidak valid." }),
});
