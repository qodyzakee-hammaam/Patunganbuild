import "server-only";
import { getCurrentUser, requireUser } from "../../lib/auth/session";
import type { BillDetailDto, BillListItemDto, InvitationPreviewDto, NotificationDto } from "../../types/bill";
import { idSchema, inviteCodeSchema } from "../../validations/common";
import { AppError, notFound } from "../errors";
import { getBillDetail, listBillsForUser } from "../services/bill.service";
import { getInvitationPreview } from "../services/member.service";
import { listNotificationsForUser } from "../services/notification.service";
import { ensureProfile, getProfileStats, type ProfileStatsDto, type UserProfileDto } from "../services/profile.service";

/** Data Access Layer untuk Server Components agar app tidak mengimpor services/prisma langsung. */

export async function getViewerProfile(): Promise<UserProfileDto | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  return ensureProfile({ id: user.id, email: user.email });
}

export async function syncAuthenticatedProfile(input: {
  id: string;
  email?: string | null;
  name?: string | null;
}): Promise<UserProfileDto> {
  return ensureProfile(input);
}

export async function getMyBills(): Promise<BillListItemDto[]> {
  const user = await requireUser();
  await ensureProfile({ id: user.id, email: user.email });
  return listBillsForUser(user.id);
}

export async function getMyBillDetail(billId: string): Promise<BillDetailDto> {
  const parsed = idSchema.safeParse(billId);
  if (!parsed.success) throw notFound();
  const user = await requireUser();
  return getBillDetail(parsed.data, user.id);
}

export async function getMyBillDetailOrNull(billId: string): Promise<BillDetailDto | null> {
  try {
    return await getMyBillDetail(billId);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

export async function getMyInvitationPreview(code: string): Promise<InvitationPreviewDto | null> {
  const parsed = inviteCodeSchema.safeParse(code);
  if (!parsed.success) return null;
  const user = await requireUser();
  await ensureProfile({ id: user.id, email: user.email });
  return getInvitationPreview(parsed.data, user.id);
}

export async function getMyNotifications(): Promise<NotificationDto[]> {
  const user = await requireUser();
  return listNotificationsForUser(user.id);
}

export async function getMyProfileWithStats(): Promise<{ profile: UserProfileDto; stats: ProfileStatsDto } | null> {
  const profile = await getViewerProfile();
  if (!profile) return null;
  const stats = await getProfileStats(profile.id);
  return { profile, stats };
}
