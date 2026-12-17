import { z } from "zod";
import { avatarColorIds } from "../domain/profile";
import { inviteCodeSchema } from "./common";

const optionalInvite = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  inviteCodeSchema.optional(),
);

const displayName = z.string({ message: "Nama wajib diisi." })
  .trim()
  .min(1, "Nama wajib diisi.")
  .max(80, "Nama maksimal 80 karakter.");

export const completeOnboardingSchema = z.object({
  name: displayName,
  inviteCode: optionalInvite,
});
export type CompleteOnboardingInput = z.output<typeof completeOnboardingSchema>;

export const updateProfileSchema = z.object({
  name: displayName,
  avatarColor: z.enum(avatarColorIds, { message: "Pilih warna tampilan profil yang valid." }),
});
export type UpdateProfileInput = z.output<typeof updateProfileSchema>;
