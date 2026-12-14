"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../../lib/auth/session";
import type { ActionResult } from "../../types/bill";
import { markNotificationsReadSchema } from "../../validations/notification";
import { markNotificationsRead } from "../services/notification.service";
import { parseInput, runAction } from "./helpers";

export async function markNotificationsReadAction(
  raw: unknown,
): Promise<ActionResult<{ updatedCount: number }>> {
  return runAction(async () => {
    const input = parseInput(markNotificationsReadSchema, raw);
    const user = await requireUser();
    const result = await markNotificationsRead(user.id, input.ids);
    revalidatePath("/", "layout");
    return result;
  });
}
