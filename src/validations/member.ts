import { z } from "zod";
import { idSchema, inviteCodeSchema } from "./common";

export const joinBillSchema = z.object({ code: inviteCodeSchema });

export const removeMemberSchema = z.object({ billId: idSchema, memberId: idSchema });

export const claimPaymentSchema = z.object({ billId: idSchema });

export const confirmPaymentSchema = z.object({ billId: idSchema, memberId: idSchema });

export const resetPaymentSchema = z.object({ billId: idSchema, memberId: idSchema });
