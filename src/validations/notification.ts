import { z } from "zod";
import { idSchema } from "./common";

export const markNotificationsReadSchema = z.object({
  ids: z.array(idSchema).min(1, "Pilih minimal satu notifikasi.").max(50, "Terlalu banyak notifikasi sekaligus.")
    .transform((ids) => [...new Set(ids)]),
});
