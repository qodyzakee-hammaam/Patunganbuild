import type { PaymentStatus } from "../domain/bill";
import type { AvatarColor } from "../domain/profile";
import type { Transfer } from "../domain/settle";
import type { ChargeMode } from "../domain/split";
import type { AppErrorCode } from "../server/errors";

export type { ChargeMode };
export type BillRole = "HOST" | "PESERTA";

export type BillMemberDto = {
  id: string;
  name: string;
  avatarColor: AvatarColor;
  role: BillRole;
  status: PaymentStatus;
};

export type BillMemberShareDto = BillMemberDto & {
  subtotal: number;
  tax: number;
  service: number;
  total: number;
};

export type BillItemDto = {
  id: string;
  name: string;
  price: number;
  qty: number;
  taxBp: number;
  serviceBp: number;
  eaterIds: string[];
};

export type BillListItemDto = {
  id: string;
  title: string;
  date: string;
  inviteCode: string;
  chargeMode: ChargeMode;
  taxBp: number;
  serviceBp: number;
  locked: boolean;
  role: BillRole;
  status: PaymentStatus;
  memberCount: number;
  itemCount: number;
  total: number;
  myTotal: number;
};

export type BillDetailDto = {
  id: string;
  title: string;
  date: string;
  inviteCode: string;
  chargeMode: ChargeMode;
  taxBp: number;
  serviceBp: number;
  locked: boolean;
  hostId: string;
  viewerRole: BillRole;
  viewerStatus: PaymentStatus;
  members: BillMemberShareDto[];
  items: BillItemDto[];
  summary: {
    subtotal: number;
    tax: number;
    service: number;
    total: number;
    unassigned: number;
  };
  transfers: Transfer[];
};

export type InvitationPreviewDto = {
  billId: string;
  title: string;
  date: string;
  hostName: string;
  memberCount: number;
  locked: boolean;
  alreadyMember: boolean;
};

export type NotificationDestination = "bill" | "settle";

export type NotificationDto = {
  id: string;
  billId: string;
  billTitle: string;
  message: string;
  destination: NotificationDestination;
  read: boolean;
  createdAt: string;
};

export type UserProfileDto = {
  id: string;
  name: string;
  email: string;
  avatarColor: AvatarColor;
  onboarded: boolean;
  createdAt: string;
};

export type ProfileStatsDto = {
  totalBills: number;
  hostedBills: number;
  joinedBills: number;
};

export type ActionFailure = {
  ok: false;
  code: AppErrorCode | "INTERNAL";
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type ActionResult<T> = { ok: true; data: T } | ActionFailure;
