"use server";

import { revalidatePath } from "next/cache";
import { afterSignIn } from "../../lib/auth/navigation";
import { requireUser } from "../../lib/auth/session";
import type { ActionResult } from "../../types/bill";
import { completeOnboardingSchema, updateProfileSchema } from "../../validations/profile";
import { completeOnboarding, updateProfile, type UserProfileDto } from "../services/profile.service";
import { parseInput, runAction } from "./helpers";

export async function completeOnboardingAction(
  raw: unknown,
): Promise<ActionResult<{ profile: UserProfileDto; redirectTo: string }>> {
  return runAction(async () => {
    const input = parseInput(completeOnboardingSchema, raw);
    const user = await requireUser();
    const profile = await completeOnboarding(user.id, input.name);
    revalidatePath("/", "layout");
    return {
      profile,
      redirectTo: afterSignIn(input.inviteCode ?? ""),
    };
  });
}

export async function updateProfileAction(raw: unknown): Promise<ActionResult<UserProfileDto>> {
  return runAction(async () => {
    const input = parseInput(updateProfileSchema, raw);
    const user = await requireUser();
    const profile = await updateProfile(user.id, input);
    revalidatePath("/", "layout");
    return profile;
  });
}
