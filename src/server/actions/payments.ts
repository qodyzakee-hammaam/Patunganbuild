"use server";

import type { PaymentStatus } from "../../domain/bill";
import { requireUser } from "../../lib/auth/session";
import type { ActionResult } from "../../types/bill";
import { claimPaymentSchema, confirmPaymentSchema, resetPaymentSchema } from "../../validations/member";
import { requireHost, requireMember } from "../policies/bill.policy";
import { claimPayment, confirmPayment, resetPayment } from "../services/payment.service";
import { parseInput, revalidateBillPaths, runAction } from "./helpers";

export async function claimPaymentAction(raw: unknown): Promise<ActionResult<{ status: PaymentStatus }>> {
  return runAction(async () => {
    const input = parseInput(claimPaymentSchema, raw);
    const user = await requireUser();
    await requireMember(input.billId, user.id);
    const result = await claimPayment(input.billId, user.id);
    revalidateBillPaths(input.billId);
    return result;
  });
}

export async function confirmPaymentAction(raw: unknown): Promise<ActionResult<{ status: PaymentStatus }>> {
  return runAction(async () => {
    const input = parseInput(confirmPaymentSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    const result = await confirmPayment(input.billId, user.id, input.memberId);
    revalidateBillPaths(input.billId);
    return result;
  });
}

export async function resetPaymentAction(raw: unknown): Promise<ActionResult<{ status: PaymentStatus }>> {
  return runAction(async () => {
    const input = parseInput(resetPaymentSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    const result = await resetPayment(input.billId, user.id, input.memberId);
    revalidateBillPaths(input.billId);
    return result;
  });
}
