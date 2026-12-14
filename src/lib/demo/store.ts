"use client";

import { useMemo, useSyncExternalStore } from "react";
import { limits, summarizeBill, type Bill, type Item, type Member, type Profile } from "../../domain/bill";

export type BillNotification = {
  id: string;
  billId: string;
  createdAt: string;
  message: string;
  destination: "bill" | "settle";
  recipientIds: string[];
  readBy: string[];
};

type Store = { profiles: Profile[]; bills: Bill[]; notifications: BillNotification[] };
type BillInput = Pick<Bill, "title" | "date" | "taxBp" | "serviceBp">;
type ItemInput = Omit<Item, "id">;

export const sampleHost: Profile = { id: "raka", name: "Raka" };
export const sampleParticipant: Profile = { id: "nadia", name: "Nadia" };
const dimas: Profile = { id: "dimas", name: "Dimas" };
const initial: Store = {
  profiles: [sampleHost, sampleParticipant, dimas],
  notifications: [],
  bills: [{
    id: "makan-bareng", title: "Makan bareng di Senopati", date: "2026-12-14", inviteCode: "MEJA08",
    taxBp: 1000, serviceBp: 500, locked: false,
    members: [
      { ...sampleHost, role: "HOST", status: "BELUM" },
      { ...sampleParticipant, role: "PESERTA", status: "BELUM" },
      { ...dimas, role: "PESERTA", status: "BELUM" },
    ],
    items: [
      { id: "ayam", name: "Ayam bakar", price: 48_000, qty: 2, eaterIds: ["raka", "nadia"] },
      { id: "teh", name: "Es teh", price: 18_000, qty: 2, eaterIds: ["nadia", "dimas"] },
      { id: "tahu", name: "Tahu cabai garam", price: 36_000, qty: 1, eaterIds: ["raka", "nadia", "dimas"] },
    ],
  }],
};

const databaseKey = "patungan:prototype:v2";
const sessionKey = "patungan:session:v2";
const changeEvent = "patungan:demo-change";
const seed = JSON.stringify(initial);
const failedRead = "__storage_failed__";
const serverSnapshot = () => undefined;
const googleProfilePrefix = "google:";

class DemoError extends Error {}

export function demoMessage(error: unknown) {
  return error instanceof DemoError ? error.message : "Penyimpanan browser gagal. Periksa pengaturan browser lalu coba lagi.";
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(changeEvent, listener);
  };
}

function getState() {
  try { return window.localStorage.getItem(databaseKey) ?? seed; }
  catch { return failedRead; }
}

function getSession() {
  try { return window.sessionStorage.getItem(sessionKey); }
  catch { return failedRead; }
}

function profileShape(value: unknown): value is Profile {
  return !!value && typeof value === "object" && "id" in value && "name" in value &&
    typeof value.id === "string" && typeof value.name === "string";
}

function validDb(value: Store) {
  return value && Array.isArray(value.profiles) && value.profiles.every(profileShape) &&
    Array.isArray(value.bills) && value.bills.every((bill) => bill && typeof bill.id === "string" &&
      typeof bill.title === "string" && typeof bill.date === "string" && Number.isFinite(Date.parse(bill.date)) &&
      typeof bill.inviteCode === "string" && typeof bill.locked === "boolean" &&
      Number.isInteger(bill.taxBp) && Number.isInteger(bill.serviceBp) &&
      Array.isArray(bill.members) && bill.members.every((member) => member &&
        (member.role === "HOST" || member.role === "PESERTA") &&
        ["BELUM", "MENUNGGU", "LUNAS"].includes(member.status) && profileShape(member)) &&
      Array.isArray(bill.items) && bill.items.every((item) => item && typeof item.id === "string" &&
        typeof item.name === "string" && Number.isSafeInteger(item.price) && item.price > 0 &&
        item.price <= limits.price && Number.isInteger(item.qty) && item.qty > 0 && item.qty <= limits.qty &&
        Array.isArray(item.eaterIds) && item.eaterIds.every((id) => typeof id === "string")));
}

function isNotification(value: unknown): value is BillNotification {
  return !!value && typeof value === "object" &&
    "id" in value && typeof value.id === "string" && "billId" in value && typeof value.billId === "string" &&
    "createdAt" in value && typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt)) &&
    "message" in value && typeof value.message === "string" &&
    "destination" in value && (value.destination === "bill" || value.destination === "settle") &&
    "recipientIds" in value && Array.isArray(value.recipientIds) && value.recipientIds.every((id) => typeof id === "string") &&
    "readBy" in value && Array.isArray(value.readBy) && value.readBy.every((id) => typeof id === "string");
}

function parse(raw: string | undefined): Store | null {
  if (raw === undefined || raw === failedRead) return null;
  try {
    const parsed: Store = JSON.parse(raw);
    if (!validDb(parsed)) return null;
    return { ...parsed, notifications: Array.isArray(parsed.notifications) ? parsed.notifications.filter(isNotification) : [] };
  } catch { return null; }
}

export function useDemo() {
  const data = useSyncExternalStore(subscribe, getState, serverSnapshot);
  const session = useSyncExternalStore(subscribe, getSession, serverSnapshot);
  const store = useMemo(() => parse(data), [data]);
  return {
    store,
    profile: store?.profiles.find((profile) => profile.id === session) ?? null,
    loading: data === undefined || session === undefined,
    unavailable: data !== undefined && (!store || session === failedRead),
  };
}

function withStore<T>(update: (store: Store) => T) {
  const save = () => {
    const store = parse(getState());
    if (!store) throw new DemoError("Data demo tidak bisa dibaca dari browser ini.");
    const result = update(store);
    window.localStorage.setItem(databaseKey, JSON.stringify(store));
    window.dispatchEvent(new Event(changeEvent));
    return result;
  };
  return navigator.locks?.request(databaseKey, save) ?? Promise.resolve().then(save);
}

function notify(store: Store, bill: Bill, message: string, options?: {
  destination: BillNotification["destination"];
  recipients: string[];
}) {
  store.notifications.unshift({
    id: crypto.randomUUID(),
    billId: bill.id,
    createdAt: new Date().toISOString(),
    message,
    destination: options?.destination ?? "bill",
    recipientIds: options ? [...new Set(options.recipients)] : bill.members.map((member) => member.id),
    readBy: [],
  });
}

export function notificationsFor(store: Store, profileId: string) {
  const bills = new Map(store.bills
    .filter((bill) => bill.members.some((member) => member.id === profileId))
    .map((bill) => [bill.id, bill.title]));

  return store.notifications.flatMap((notification) => {
    const billTitle = bills.get(notification.billId);
    return billTitle && notification.recipientIds.includes(profileId) ? [{
      notification,
      billTitle,
      read: notification.readBy.includes(profileId),
    }] : [];
  });
}

export function markNotificationsRead(ids: string[]) {
  return withStore((store) => {
    const profile = activeProfile(store);
    const requested = new Set(ids);
    for (const { notification, read } of notificationsFor(store, profile.id)) {
      if (requested.has(notification.id) && !read) {
        notification.readBy.push(profile.id);
      }
    }
  });
}

function activeProfile(store: Store) {
  const profile = store.profiles.find((person) => person.id === getSession());
  if (!profile) throw new DemoError("Masuk ke demo terlebih dahulu.");
  return profile;
}

function getBill(store: Store, id: string) {
  const bill = store.bills.find((entry) => entry.id === id);
  if (!bill) throw new DemoError("Tagihan tidak tersedia di browser ini.");
  return bill;
}

function getMember(bill: Bill, profile: Profile) {
  const member = bill.members.find((person) => person.id === profile.id);
  if (!member) throw new DemoError("Akses tagihan memerlukan undangan.");
  return member;
}

function assertHost(member: Member) {
  if (member.role !== "HOST") throw new DemoError("Aksi ini hanya tersedia untuk Host.");
}

function assertOpen(bill: Bill) {
  if (bill.locked) throw new DemoError("Pilihan item sudah dikunci.");
}

function changeAmounts(bill: Bill, update: () => void) {
  const before = new Map(summarizeBill(bill).members.map((member) => [member.id, member.total]));
  update();
  for (const member of summarizeBill(bill).members) {
    if (member.total !== before.get(member.id)) {
      const affected = bill.members.find((person) => person.id === member.id);
      if (affected) affected.status = "BELUM";
    }
  }
}

export function selectDemoProfile(profile: Profile) {
  window.sessionStorage.setItem(sessionKey, profile.id);
  window.dispatchEvent(new Event(changeEvent));
}

export function isGoogleDemoProfile(profile: Profile) {
  return profile.id.startsWith(googleProfilePrefix);
}

export async function enterGoogleDemo(profile: Profile) {
  const id = `${googleProfilePrefix}${profile.id}`;
  const saved = await withStore((store) => {
    const existing = store.profiles.find((person) => person.id === id);
    if (existing) return existing;
    const account = { id, name: profile.name };
    store.profiles.push(account);
    return account;
  });
  selectDemoProfile(saved);
}

export async function logoutGoogleDemo() {
  const response = await fetch("/auth/logout", { method: "POST" });
  if (!response.ok) throw new DemoError("Akun Google belum bisa dikeluarkan. Coba lagi.");
}

export function signOutDemo() {
  window.sessionStorage.removeItem(sessionKey);
  window.dispatchEvent(new Event(changeEvent));
}

export async function enterDemo(alias: string, register: boolean) {
  const name = alias.trim();
  if (!name || name.length > 40) throw new DemoError("Gunakan nama demo 1–40 karakter.");
  const profile = await withStore((store) => {
    const match = store.profiles.find((person) => !isGoogleDemoProfile(person) && person.name.toLowerCase() === name.toLowerCase());
    if (match && !register) return match;
    if (match) throw new DemoError("Nama demo ini sudah ada. Masuk dengan nama tersebut.");
    if (!register) throw new DemoError("Profil demo belum ada. Buat profil terlebih dahulu.");
    const newProfile = { id: crypto.randomUUID(), name };
    store.profiles.push(newProfile);
    return newProfile;
  });
  selectDemoProfile(profile);
}

export function createBill(input: BillInput) {
  return withStore((store) => {
    const profile = activeProfile(store);
    const title = input.title.trim();
    const validRate = (rate: number) => Number.isInteger(rate) && rate >= 0 && rate <= limits.percent * 100;
    if (!title || title.length > 72 || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
      !Number.isFinite(Date.parse(input.date)) || !validRate(input.taxBp) || !validRate(input.serviceBp)) {
      throw new DemoError("Periksa judul, tanggal, dan persentase tagihan.");
    }
    const id = crypto.randomUUID();
    const bill: Bill = {
      ...input, id, title, inviteCode: id.replaceAll("-", "").toUpperCase().slice(0, 12),
      locked: false, items: [], members: [{ ...profile, role: "HOST", status: "BELUM" }],
    };
    store.bills.unshift(bill);
    notify(store, bill, `${profile.name} membuat tagihan.`);
    return bill.id;
  });
}

export function joinBill(code: string) {
  return withStore((store) => {
    const profile = activeProfile(store);
    const bill = store.bills.find((entry) => entry.inviteCode === code);
    if (!bill) throw new DemoError("Kode undangan tidak ditemukan di browser ini.");
    if (bill.members.some((member) => member.id === profile.id)) return bill.id;
    assertOpen(bill);
    if (bill.members.length >= limits.members) throw new DemoError("Jumlah anggota sudah mencapai batas demo.");
    bill.members.push({ ...profile, role: "PESERTA", status: "BELUM" });
    notify(store, bill, `${profile.name} bergabung sebagai peserta.`);
    return bill.id;
  });
}

export function saveItem(billId: string, input: ItemInput, previous?: Item) {
  return withStore((store) => {
    const bill = getBill(store, billId);
    const actor = getMember(bill, activeProfile(store));
    assertHost(actor);
    assertOpen(bill);
    const name = input.name.trim();
    if (!name || name.length > 64 || !Number.isInteger(input.price) || input.price < 1 ||
      input.price > limits.price || !Number.isInteger(input.qty) || input.qty < 1 ||
      input.qty > limits.qty || input.eaterIds.some((eater) => !bill.members.some((member) => member.id === eater))) {
      throw new DemoError("Periksa nama, harga, jumlah, dan anggota item.");
    }
    const id = previous?.id;
    const current = bill.items.find((entry) => entry.id === id);
    if (previous && JSON.stringify(current) !== JSON.stringify(previous)) {
      throw new DemoError("Item sudah berubah. Tutup formulir dan buka kembali untuk mengedit.");
    }
    const item: Item = { ...input, name, id: id ?? crypto.randomUUID(), eaterIds: [...new Set(input.eaterIds)] };
    if (current && current.name === item.name && current.price === item.price && current.qty === item.qty &&
      current.eaterIds.length === item.eaterIds.length && current.eaterIds.every((eater) => item.eaterIds.includes(eater))) return;
    if (!id && bill.items.length >= limits.items) throw new DemoError("Jumlah item sudah mencapai batas demo.");
    changeAmounts(bill, () => {
      bill.items = id ? bill.items.map((entry) => entry.id === id ? item : entry) : [...bill.items, item];
    });
    notify(store, bill, `${actor.name} ${id ? "memperbarui" : "menambahkan"} item “${item.name}”.`);
  });
}

export function deleteItem(billId: string, id: string) {
  return withStore((store) => {
    const bill = getBill(store, billId);
    const actor = getMember(bill, activeProfile(store));
    assertHost(actor);
    assertOpen(bill);
    const item = bill.items.find((entry) => entry.id === id);
    if (!item) return;
    changeAmounts(bill, () => { bill.items = bill.items.filter((item) => item.id !== id); });
    notify(store, bill, `${actor.name} menghapus item “${item.name}”.`);
  });
}

export function chooseItem(billId: string, id: string, included: boolean) {
  return withStore((store) => {
    const bill = getBill(store, billId);
    const member = getMember(bill, activeProfile(store));
    assertOpen(bill);
    const item = bill.items.find((entry) => entry.id === id);
    if (!item) throw new DemoError("Item sudah tidak tersedia.");
    if (item.eaterIds.includes(member.id) === included) return;
    changeAmounts(bill, () => {
      item.eaterIds = item.eaterIds.filter((eater) => eater !== member.id);
      if (included) item.eaterIds.push(member.id);
    });
    notify(store, bill, `${member.name} ${included ? "memilih" : "membatalkan pilihan"} item “${item.name}”.`);
  });
}

export function toggleLock(billId: string) {
  return withStore((store) => {
    const bill = getBill(store, billId);
    const actor = getMember(bill, activeProfile(store));
    assertHost(actor);
    if (!bill.locked && (!bill.items.length || bill.items.some((item) => !item.eaterIds.length))) {
      throw new DemoError("Tetapkan minimal satu anggota pada setiap item sebelum mengunci.");
    }
    bill.locked = !bill.locked;
    notify(store, bill, `${actor.name} ${bill.locked ? "mengunci pilihan item" : "membuka kembali pilihan item"}.`);
  });
}

export function updatePayment(billId: string, memberId?: string) {
  return withStore((store) => {
    const bill = getBill(store, billId);
    const actor = getMember(bill, activeProfile(store));
    if (!bill.locked) throw new DemoError("Host perlu mengunci pilihan terlebih dahulu.");
    if (memberId) assertHost(actor);
    const target = bill.members.find((member) => member.id === (memberId ?? actor.id));
    const expected = memberId ? "MENUNGGU" : "BELUM";
    if (!target || target.role !== "PESERTA" || target.status !== expected ||
      !summarizeBill(bill).members.some((member) => member.id === target.id && member.total > 0)) {
      throw new DemoError("Status pembayaran sudah berubah atau tidak tersedia.");
    }
    target.status = memberId ? "LUNAS" : "MENUNGGU";
    notify(store, bill, memberId ? `${actor.name} mengonfirmasi pembayaran ${target.name}.` : `${actor.name} menandai pembayarannya sudah dikirim.`, {
      destination: "settle",
      recipients: [...bill.members.filter((member) => member.role === "HOST").map((member) => member.id), target.id],
    });
  });
}
