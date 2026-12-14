import "server-only";
import { requireUser } from "../../lib/auth/session";
import type { BillDetailDto, BillListItemDto } from "../../types/bill";
import { idSchema } from "../../validations/common";
import { notFound } from "../errors";
import { getBillDetail, listBillsForUser } from "../services/bill.service";

/** Data Access Layer untuk Server Components agar app tidak mengimpor services/prisma langsung. */
export async function getMyBills(): Promise<BillListItemDto[]> {
  const user = await requireUser();
  return listBillsForUser(user.id);
}

export async function getMyBillDetail(billId: string): Promise<BillDetailDto> {
  const parsed = idSchema.safeParse(billId);
  if (!parsed.success) throw notFound();
  const user = await requireUser();
  return getBillDetail(parsed.data, user.id);
}
