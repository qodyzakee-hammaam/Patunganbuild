import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import type { ActionResult } from "../../types/bill";
import { fieldErrors } from "../../validations/common";
import { AppError, invalid } from "../errors";

export function parseInput<T extends z.ZodType>(schema: T, raw: unknown): z.output<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const errors = fieldErrors(result.error);
    const firstMessage = result.error.issues[0]?.message ?? "Periksa kembali data yang dikirim.";
    throw invalid(firstMessage, errors);
  }
  return result.data;
}

export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof AppError) {
      return {
        ok: false,
        code: error.code,
        message: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      };
    }
    console.error("[patungan:action]", error instanceof Error ? error.message : "Unexpected error");
    return {
      ok: false,
      code: "INTERNAL",
      message: "Terjadi kesalahan di server. Coba beberapa saat lagi.",
    };
  }
}

export function revalidateBillPaths(billId?: string) {
  revalidatePath("/", "layout");
  revalidatePath("/bills");
  if (billId) {
    revalidatePath(`/bills/${billId}`);
    revalidatePath(`/bills/${billId}/settle`);
  }
}
