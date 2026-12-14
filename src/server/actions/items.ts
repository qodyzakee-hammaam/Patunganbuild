"use server";

import { requireUser } from "../../lib/auth/session";
import type { ActionResult } from "../../types/bill";
import { chooseItemSchema, createItemSchema, deleteItemSchema, updateItemSchema } from "../../validations/item";
import { requireHost, requireSelfOrHost } from "../policies/bill.policy";
import { createItem, deleteItem, setItemEater, updateItem } from "../services/item.service";
import { parseInput, revalidateBillPaths, runAction } from "./helpers";

export async function createItemAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const input = parseInput(createItemSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    const created = await createItem(user.id, input);
    revalidateBillPaths(input.billId);
    return created;
  });
}

export async function updateItemAction(raw: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const input = parseInput(updateItemSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    const updated = await updateItem(user.id, input);
    revalidateBillPaths(input.billId);
    return updated;
  });
}

export async function deleteItemAction(raw: unknown): Promise<ActionResult<{ itemId: string }>> {
  return runAction(async () => {
    const input = parseInput(deleteItemSchema, raw);
    const user = await requireUser();
    await requireHost(input.billId, user.id);
    await deleteItem(user.id, input.billId, input.itemId);
    revalidateBillPaths(input.billId);
    return { itemId: input.itemId };
  });
}

export async function chooseItemAction(raw: unknown): Promise<ActionResult<{ itemId: string; included: boolean }>> {
  return runAction(async () => {
    const input = parseInput(chooseItemSchema, raw);
    const user = await requireUser();
    const targetUserId = input.targetUserId ?? user.id;
    await requireSelfOrHost(input.billId, user.id, targetUserId);
    await setItemEater(user.id, { ...input, targetUserId });
    revalidateBillPaths(input.billId);
    return { itemId: input.itemId, included: input.included };
  });
}
