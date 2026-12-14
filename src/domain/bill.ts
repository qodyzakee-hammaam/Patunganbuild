export type PaymentStatus = "BELUM" | "MENUNGGU" | "LUNAS";
export type Profile = { id: string; name: string };
export type Member = Profile & { role: "HOST" | "PESERTA"; status: PaymentStatus };
export type Item = { id: string; name: string; price: number; qty: number; eaterIds: string[] };
export type Bill = {
  id: string;
  title: string;
  date: string;
  inviteCode: string;
  taxBp: number;
  serviceBp: number;
  locked: boolean;
  members: Member[];
  items: Item[];
};

export const limits = { items: 40, members: 30, price: 99_999_999, qty: 99, percent: 100 };
export const paymentLabels: Record<PaymentStatus, string> = {
  BELUM: "Belum bayar",
  MENUNGGU: "Menunggu konfirmasi",
  LUNAS: "Lunas",
};

// Logika hitung dipisah ke money.ts dan split.ts; diekspor ulang agar kontrak lama tetap berlaku.
import { summarizeBill as summarizeSplit } from "./split";
export { rupiah } from "./money";

export function summarizeBill(bill: Bill) {
  return summarizeSplit(bill);
}

export function billDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "UTC" }).format(new Date(value));
}
