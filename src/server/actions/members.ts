"use server";

import { requireUser } from "../../lib/auth/session";
import type { ActionResult } from "../../types/bill";
import { joinBillSchema, removeMemberSchema } from "../../validations/member";
import { requireHost } from "../policies/bill.policy";
import { joinBillByCode, removeMember } from "../services/member.service";
import { parseInput, revalidateBillPaths, runAction } from "./helpers";

export async function joinBillAction(raw: unknown): Promise<ActionResult<{ billId: string; alreadyMember: boolean }>> {
  return runAction(async () => {
    const input = parseInput(joinBillSchema, raw);
    const user = await requireUser();
    const result = await joinBillByCode(user.id, input.code);
    revalidateBillPaths(result.billId);
    return result;
  });
}

export async function removeMemberAction(raw: unknown): Promise<ActionResult<{ memberId: string }>> {
  return runAction(async () => {
    const input = parseInput(removeMemberSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    await removeMember(input.billId, user.id, input.memberId);
    revalidateBillPaths(input.billId);
    return { memberId: input.memberId };
  });
}
