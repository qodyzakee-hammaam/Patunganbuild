"use server";

import { requireUser } from "../../lib/auth/session";
import type { ActionResult } from "../../types/bill";
import { billIdSchema, createBillSchema, setBillLockSchema, updateBillChargesSchema } from "../../validations/bill";
import { requireHost } from "../policies/bill.policy";
import { createBill, deleteBill, setBillLock, updateBillCharges } from "../services/bill.service";
import { parseInput, revalidateBillPaths, runAction } from "./helpers";

export async function createBillAction(raw: unknown): Promise<ActionResult<{ id: string; inviteCode: string }>> {
  return runAction(async () => {
    const input = parseInput(createBillSchema, raw);
    const user = await requireUser();
    const created = await createBill(user.id, input);
    revalidateBillPaths(created.id);
    return created;
  });
}

export async function setBillLockAction(raw: unknown): Promise<ActionResult<{ locked: boolean }>> {
  return runAction(async () => {
    const input = parseInput(setBillLockSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    const result = await setBillLock(input.billId, user.id, input.locked);
    revalidateBillPaths(input.billId);
    return result;
  });
}

export async function updateBillChargesAction(
  raw: unknown,
): Promise<ActionResult<{ taxPercent: string; servicePercent: string }>> {
  return runAction(async () => {
    const input = parseInput(updateBillChargesSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    const result = await updateBillCharges(user.id, input);
    revalidateBillPaths(input.billId);
    return result;
  });
}

export async function deleteBillAction(raw: unknown): Promise<ActionResult<{ billId: string }>> {
  return runAction(async () => {
    const input = parseInput(billIdSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    await deleteBill(input.billId, user.id);
    revalidateBillPaths(input.billId);
    return { billId: input.billId };
  });
}
