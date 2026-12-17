"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { billDate, limits, paymentLabels, rupiah, type PaymentStatus } from "../../domain/bill";
import { allocate, applyRate } from "../../domain/money";
import { getAvatarTheme, getInitials } from "../../domain/profile";
import { invitePath } from "../../lib/auth/navigation";
import { useRealtimeSync } from "../../lib/supabase/realtime";
import { deleteBillAction, setBillLockAction, updateBillChargesAction } from "../../server/actions/bills";
import { chooseItemAction, createItemAction, deleteItemAction, updateItemAction } from "../../server/actions/items";
import { claimPaymentAction, confirmPaymentAction } from "../../server/actions/payments";
import type { BillDetailDto, BillItemDto, BillMemberShareDto } from "../../types/bill";
import { Icon } from "../ui/icon";
import { Alert, useServerAction } from "./ui-feedback";

type DialogState = { kind: "add" } | { kind: "edit" | "delete"; item: BillItemDto };

function StatusBadge({ status }: { status: PaymentStatus }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{paymentLabels[status]}</span>;
}

function BillDialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector("input")?.focus();
  }, []);

  return (
    <dialog ref={ref} className="bill-dialog" aria-labelledby="dialog-title" onClose={close}>
      <div className="dialog-header">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-button" onClick={() => ref.current?.close()} aria-label="Tutup dialog">
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function ItemEditor({ bill, dialog, close }: { bill: BillDetailDto; dialog: DialogState; close: () => void }) {
  const router = useRouter();
  const action = useServerAction();
  const item = dialog.kind === "add" ? undefined : dialog.item;
  const perItemCharges = bill.chargeMode === "PER_ITEM";

  const [priceText, setPriceText] = useState(item ? String(item.price) : "");
  const [qtyText, setQtyText] = useState(String(item?.qty ?? 1));
  const [taxText, setTaxText] = useState(item ? String(item.taxBp / 100) : "0");
  const [serviceText, setServiceText] = useState(item ? String(item.serviceBp / 100) : "0");
  const [selectedEaters, setSelectedEaters] = useState<string[]>(item?.eaterIds ?? []);

  const parsedPrice = Number(priceText);
  const parsedQty = Number(qtyText);
  const parsedTax = Number(taxText);
  const parsedService = Number(serviceText);
  const validPrice = Number.isInteger(parsedPrice) && parsedPrice >= 1 && parsedPrice <= limits.price;
  const validQty = Number.isInteger(parsedQty) && parsedQty >= 1 && parsedQty <= limits.qty;
  const validTax = Number.isFinite(parsedTax) && parsedTax >= 0 && parsedTax <= limits.percent;
  const validService = Number.isFinite(parsedService) && parsedService >= 0 && parsedService <= limits.percent;
  const lineSubtotal = validPrice && validQty ? parsedPrice * parsedQty : 0;
  const lineTax = perItemCharges && lineSubtotal > 0 && validTax ? applyRate(lineSubtotal, Math.round(parsedTax * 100)) : 0;
  const lineService = perItemCharges && lineSubtotal > 0 && validService ? applyRate(lineSubtotal, Math.round(parsedService * 100)) : 0;
  const lineTotal = lineSubtotal + lineTax + lineService;

  const validMemberIds = new Set(bill.members.map((member) => member.id));
  const activeEaters = selectedEaters.filter((id) => validMemberIds.has(id));
  const eaterCount = activeEaters.length;
  const shares = lineTotal > 0 && eaterCount > 0 ? allocate(lineTotal, Array(eaterCount).fill(1)) : [];
  const minShare = shares.length ? Math.min(...shares) : 0;
  const maxShare = shares.length ? Math.max(...shares) : 0;
  const singleEaterName = eaterCount === 1
    ? bill.members.find((member) => member.id === activeEaters[0])?.name
    : undefined;

  function toggleEater(memberId: string, checked: boolean) {
    setSelectedEaters((prev) =>
      checked ? [...new Set([...prev, memberId])] : prev.filter((id) => id !== memberId),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);

    const result = await action.run<unknown>(async () => {
      if (dialog.kind === "delete") {
        return deleteItemAction({ billId: bill.id, itemId: dialog.item.id });
      }
      const payload = {
        billId: bill.id,
        name: String(fields.get("name") ?? ""),
        price: Number(fields.get("price")),
        qty: Number(fields.get("qty")),
        taxPercent: perItemCharges ? Number(taxText || 0) : 0,
        servicePercent: perItemCharges ? Number(serviceText || 0) : 0,
        eaterIds: activeEaters,
      };
      if (dialog.kind === "edit") {
        return updateItemAction({ ...payload, itemId: dialog.item.id });
      }
      return createItemAction(payload);
    });

    if (result) {
      form.closest("dialog")?.close();
      router.refresh();
    }
  }

  const title = dialog.kind === "add" ? "Tambah item" : dialog.kind === "edit" ? "Edit item" : "Hapus item";

  return (
    <BillDialog title={title} close={close}>
      <form className="stack-form" onSubmit={submit}>
        {dialog.kind === "delete" ? (
          <p className="subtle">Hapus {dialog.item.name} dari tagihan? Bagian anggota akan dihitung ulang.</p>
        ) : (
          <>
            <label htmlFor="item-name">Nama item</label>
            <input id="item-name" name="name" defaultValue={item?.name} placeholder="Ayam bakar" maxLength={64} required />
            <div className="form-columns">
              <div>
                <label htmlFor="item-price">Harga satuan (Rp)</label>
                <input
                  id="item-price"
                  name="price"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={limits.price}
                  step="1"
                  value={priceText}
                  onChange={(event) => setPriceText(event.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="item-qty">Jumlah</label>
                <input
                  id="item-qty"
                  name="qty"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={limits.qty}
                  step="1"
                  value={qtyText}
                  onChange={(event) => setQtyText(event.target.value)}
                  required
                />
              </div>
            </div>
            {perItemCharges && (
              <div className="charge-config-box">
                <div className="form-columns">
                  <div>
                    <label htmlFor="item-tax">Pajak item (%)</label>
                    <input
                      id="item-tax"
                      name="tax"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={limits.percent}
                      step="0.01"
                      value={taxText}
                      onChange={(event) => setTaxText(event.target.value)}
                    />
                    <div className="rate-presets" role="group" aria-label="Pilihan cepat pajak item">
                      {["0", "10", "11"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`rate-chip${Number(taxText) === Number(preset) ? " rate-chip-active" : ""}`}
                          onClick={() => setTaxText(preset)}
                        >
                          {preset}%
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="item-service">Layanan item (%)</label>
                    <input
                      id="item-service"
                      name="service"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={limits.percent}
                      step="0.01"
                      value={serviceText}
                      onChange={(event) => setServiceText(event.target.value)}
                    />
                    <div className="rate-presets" role="group" aria-label="Pilihan cepat layanan item">
                      {["0", "5", "10"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`rate-chip${Number(serviceText) === Number(preset) ? " rate-chip-active" : ""}`}
                          onClick={() => setServiceText(preset)}
                        >
                          {preset}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
            <fieldset className="member-picker">
              <legend>Siapa yang ikut makan? ({bill.members.length} anggota)</legend>
              {bill.members.map((member) => (
                <label className="check-label" key={member.id}>
                  <input
                    name="eater"
                    type="checkbox"
                    value={member.id}
                    checked={activeEaters.includes(member.id)}
                    onChange={(event) => toggleEater(member.id, event.target.checked)}
                  />
                  {member.name}
                </label>
              ))}
            </fieldset>
            <div className="item-warning" role="note" aria-live="polite">
              <Icon name="alert" size={18} />
              <div className="item-warning-body">
                <strong>Perhatian pengisian item</strong>
                <span>
                  Pastikan <strong>harga satuan</strong>, <strong>jumlah</strong>, dan <strong>teman yang ikut makan</strong> sesuai.{" "}
                  {perItemCharges
                    ? "Total item (harga satuan × jumlah + pajak & layanan item) akan dibagi rata ke seluruh teman yang dipilih."
                    : "Total item (harga satuan × jumlah) akan dibagi rata ke seluruh teman yang dipilih."}
                </span>
                {lineTotal > 0 && (
                  <div className="item-warning-summary">
                    <span>
                      Total: <strong>{parsedQty} × {rupiah(parsedPrice)}</strong>
                      {perItemCharges && (lineTax > 0 || lineService > 0) && (
                        <> + pajak/layanan {rupiah(lineTax + lineService)}</>
                      )}
                      {" = "}
                      <strong>{rupiah(lineTotal)}</strong>
                    </span>
                    {eaterCount > 0 ? (
                      <>
                        {" · "}
                        <span>
                          Dibagi ke <strong>{eaterCount} orang</strong>:{" "}
                          <strong>
                            {minShare === maxShare ? `${rupiah(maxShare)}/orang` : `${rupiah(minShare)}–${rupiah(maxShare)}/orang`}
                          </strong>
                        </span>
                      </>
                    ) : (
                      <p className="item-warning-note">
                        Belum ada teman yang dipilih — item ini belum masuk ke bagian siapa pun sampai ada yang mencentangnya.
                      </p>
                    )}
                    {parsedQty > 1 && eaterCount === 1 && (
                      <p className="item-warning-note">
                        {parsedQty} porsi ({rupiah(lineTotal)}) akan ditanggung sepenuhnya oleh {singleEaterName ?? "1 orang"}.
                      </p>
                    )}
                    {parsedQty > 1 && eaterCount > 1 && parsedQty !== eaterCount && (
                      <p className="item-warning-note">
                        Jumlah porsi ({parsedQty}) berbeda dengan jumlah teman yang dipilih ({eaterCount} orang) — total {rupiah(lineTotal)} tetap dibagi rata ke {eaterCount} orang.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
        <Alert message={action.error} />
        <button type="submit" className="button button-primary" disabled={action.pending}>
          {action.pending ? "Menyimpan…" : dialog.kind === "delete" ? "Hapus item" : "Simpan item"}{" "}
          <Icon name={dialog.kind === "delete" ? "trash" : "check"} size={17} />
        </button>
      </form>
    </BillDialog>
  );
}

const noSubscriptions = () => () => {};
const browserOrigin = () => window.location.origin;
const emptyOrigin = () => "";

function InvitationCard({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const [copyError, setCopyError] = useState("");
  const link = useRef<HTMLAnchorElement>(null);
  const origin = useSyncExternalStore(noSubscriptions, browserOrigin, emptyOrigin);
  const path = invitePath(code);

  async function copy() {
    setCopyError("");
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setManual(false);
    } catch {
      setCopied(false);
      setManual(true);
      if (link.current) {
        link.current.focus();
        window.getSelection()?.selectAllChildren(link.current);
      } else {
        setCopyError("Gagal menyalin tautan otomatis. Salin kode secara manual.");
      }
    }
  }

  return (
    <section className="panel sidebar-card">
      <span className="icon-tile"><Icon name="link" size={21} /></span>
      <h2>Undang peserta</h2>
      <p className="subtle">Bagikan kode <strong>{code}</strong> atau tautan ini agar temanmu bisa bergabung.</p>
      <Link className="invite-link" ref={link} href={path}>{origin}{path} <Icon name="diagonal" size={17} /></Link>
      <div className="invitation-actions">
        <button className="button button-outline" type="button" onClick={copy}>
          {copied ? "Tautan tersalin" : "Salin tautan"}
        </button>
      </div>
      <span className="sr-only" role="status">{copied ? "Tautan undangan disalin." : ""}</span>
      {manual && <p className="subtle" role="status">Salin tautan yang dipilih untuk dibagikan.</p>}
      <Alert message={copyError} />
    </section>
  );
}

function ChargesDialog({ bill, close }: { bill: BillDetailDto; close: () => void }) {
  const router = useRouter();
  const action = useServerAction();
  const [taxText, setTaxText] = useState(String(bill.taxBp / 100));
  const [serviceText, setServiceText] = useState(String(bill.serviceBp / 100));

  const taxNum = Number(taxText);
  const serviceNum = Number(serviceText);
  const validTax = Number.isFinite(taxNum) && taxNum >= 0 && taxNum <= limits.percent;
  const validService = Number.isFinite(serviceNum) && serviceNum >= 0 && serviceNum <= limits.percent;
  const previewTax = validTax ? applyRate(bill.summary.subtotal, Math.round(taxNum * 100)) : 0;
  const previewService = validService ? applyRate(bill.summary.subtotal, Math.round(serviceNum * 100)) : 0;
  const previewTotal = bill.summary.subtotal + previewTax + previewService;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await action.run(() =>
      updateBillChargesAction({
        billId: bill.id,
        taxPercent: Number(taxText || 0),
        servicePercent: Number(serviceText || 0),
      }),
    );
    if (result) {
      form.closest("dialog")?.close();
      router.refresh();
    }
  }

  return (
    <BillDialog title="Atur pajak & layanan" close={close}>
      <form className="stack-form" onSubmit={submit}>
        <p className="subtle">
          Pajak dan biaya layanan dihitung proporsional sesuai subtotal pesanan tiap anggota.
        </p>
        <div className="form-columns">
          <div>
            <label htmlFor="edit-bill-tax">Pajak (%)</label>
            <input
              id="edit-bill-tax"
              name="tax"
              type="number"
              inputMode="decimal"
              min="0"
              max={limits.percent}
              step="0.01"
              value={taxText}
              onChange={(event) => setTaxText(event.target.value)}
              disabled={action.pending}
              required
            />
          </div>
          <div>
            <label htmlFor="edit-bill-service">Layanan (%)</label>
            <input
              id="edit-bill-service"
              name="service"
              type="number"
              inputMode="decimal"
              min="0"
              max={limits.percent}
              step="0.01"
              value={serviceText}
              onChange={(event) => setServiceText(event.target.value)}
              disabled={action.pending}
              required
            />
          </div>
        </div>
        {bill.summary.subtotal > 0 && validTax && validService && (
          <div className="inline-empty" role="note">
            Perkiraan total: <strong>{rupiah(previewTotal)}</strong> (pajak {rupiah(previewTax)}, layanan {rupiah(previewService)})
          </div>
        )}
        <Alert message={action.error} />
        <div className="dialog-actions">
          <button type="submit" className="button button-primary" disabled={action.pending}>
            {action.pending ? "Menyimpan…" : "Simpan"} <Icon name="check" size={17} />
          </button>
          <button type="button" className="button button-outline" disabled={action.pending} onClick={close}>
            Batal
          </button>
        </div>
      </form>
    </BillDialog>
  );
}

function DeleteBillDialog({ bill, close }: { bill: BillDetailDto; close: () => void }) {
  const router = useRouter();
  const action = useServerAction();

  async function confirmDelete() {
    const result = await action.run(() => deleteBillAction({ billId: bill.id }));
    if (result) {
      close();
      router.replace("/bills");
      router.refresh();
    }
  }

  return (
    <BillDialog title="Hapus tagihan" close={close}>
      <div className="stack-form">
        <p className="subtle">
          Yakin ingin menghapus <strong>{bill.title}</strong>? Seluruh item, pilihan pesanan, dan catatan pembayaran pada tagihan ini akan dihapus permanen.
        </p>
        <Alert message={action.error} />
        <div className="dialog-actions">
          <button
            type="button"
            className="button button-danger"
            disabled={action.pending}
            onClick={confirmDelete}
          >
            {action.pending ? "Menghapus…" : "Ya, hapus tagihan"} <Icon name="trash" size={17} />
          </button>
          <button type="button" className="button button-outline" disabled={action.pending} onClick={close}>
            Batal
          </button>
        </div>
      </div>
    </BillDialog>
  );
}

function TotalCard({
  bill,
  mine,
  isHost,
  onEditCharges,
}: {
  bill: BillDetailDto;
  mine: BillMemberShareDto;
  isHost: boolean;
  onEditCharges?: () => void;
}) {
  const amount = isHost ? bill.summary : mine;
  const perItem = bill.chargeMode === "PER_ITEM";
  const breakdownItems = isHost
    ? bill.items.map((item) => ({
        id: item.id,
        name: item.name,
        meta: item.qty > 1 ? `${item.qty}×` : item.eaterIds.length === 0 ? "belum dipilih" : "",
        amount: item.price * item.qty,
      }))
    : bill.items.flatMap((item) => {
        const eaters = bill.members.filter((member) => item.eaterIds.includes(member.id));
        const myIndex = eaters.findIndex((member) => member.id === mine.id);
        if (myIndex === -1) return [];
        const shares = allocate(item.price * item.qty, eaters.map(() => 1));
        return [{
          id: item.id,
          name: item.name,
          meta: eaters.length > 1 ? `dibagi ${eaters.length}` : "",
          amount: shares[myIndex],
        }];
      });

  return (
    <section className="panel sidebar-card total-card">
      <div className="total-card-heading">
        <h2>{isHost ? "Ringkasan tagihan" : "Bagian saya"}</h2>
        {perItem ? (
          <span className="badge">Pajak per item</span>
        ) : (
          isHost && !bill.locked && onEditCharges && (
            <button
              type="button"
              className="text-link total-edit-link"
              onClick={onEditCharges}
            >
              <Icon name="edit" size={15} /> Atur pajak &amp; layanan
            </button>
          )
        )}
      </div>
      {breakdownItems.length > 0 ? (
        <ul
          className="my-share-items"
          role="list"
          aria-label={isHost ? "Rincian item tagihan" : "Rincian pesanan saya"}
        >
          {breakdownItems.map((entry) => (
            <li key={entry.id}>
              <span className="my-share-item-name">
                {entry.name}
                {entry.meta && <small>{entry.meta}</small>}
              </span>
              <strong>{rupiah(entry.amount)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="subtle my-share-empty">
          {isHost ? "Belum ada item yang dicatat." : "Belum ada item yang dipilih."}
        </p>
      )}
      <dl>
        <div><dt>Subtotal</dt><dd>{rupiah(amount.subtotal)}</dd></div>
        <div><dt>{perItem ? "Pajak (per item)" : `Pajak (${bill.taxBp / 100}%)`}</dt><dd>{rupiah(amount.tax)}</dd></div>
        <div><dt>{perItem ? "Layanan (per item)" : `Layanan (${bill.serviceBp / 100}%)`}</dt><dd>{rupiah(amount.service)}</dd></div>
        <div className="grand-total"><dt>Total</dt><dd>{rupiah(amount.total)}</dd></div>
      </dl>
      {isHost && bill.summary.unassigned > 0 && (
        <p className="subtle">Subtotal item yang belum dipilih: {rupiah(bill.summary.unassigned)}</p>
      )}
    </section>
  );
}

function MenuPanel({ bill, viewerId }: { bill: BillDetailDto; viewerId: string }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [choice, setChoice] = useState<{ itemId: string; included: boolean } | null>(null);
  const action = useServerAction();
  const isHost = bill.viewerRole === "HOST";

  async function pickItem(itemId: string, included: boolean) {
    setChoice({ itemId, included });
    try {
      const result = await action.run(() => chooseItemAction({ billId: bill.id, itemId, included }));
      if (result) router.refresh();
    } finally {
      setChoice(null);
    }
  }

  return (
    <section className="panel detail-panel" aria-labelledby="items-title">
      <div className="panel-heading">
        <div>
          <h2 id="items-title">Item tagihan</h2>
          <p className="subtle">
            {isHost ? "Kelola menu dan tentukan siapa yang berbagi tiap item." : "Centang item yang kamu makan atau bagi dengan teman."}
          </p>
        </div>
        {isHost && !bill.locked && (
          <button className="button button-primary" type="button" onClick={() => setDialog({ kind: "add" })}>
            <Icon name="plus" /> Tambah item
          </button>
        )}
      </div>
      {bill.items.length ? (
        <ul className="item-list" role="list">
          {bill.items.map((item) => {
            const selected = choice?.itemId === item.id ? choice.included : item.eaterIds.includes(viewerId);
            const eaters = bill.members.filter((person) => item.eaterIds.includes(person.id));
            return (
              <li className={`item-row${selected && !isHost ? " item-selected" : ""}`} key={item.id}>
                {!isHost && (
                  <label className="item-check">
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={bill.locked || action.pending}
                      aria-label={`Pilih ${item.name}`}
                      onChange={(event) => pickItem(item.id, event.target.checked)}
                    />
                  </label>
                )}
                <div className="item-name">
                  <strong>{item.name}</strong>
                  <small>
                    {item.qty} × {rupiah(item.price)}
                    {bill.chargeMode === "PER_ITEM" && (item.taxBp > 0 || item.serviceBp > 0) && (
                      <span className="item-charge-tag">
                        {[
                          item.taxBp > 0 ? `Pajak ${item.taxBp / 100}%` : "",
                          item.serviceBp > 0 ? `Layanan ${item.serviceBp / 100}%` : "",
                        ].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </small>
                  <span className="eater-label">
                    {eaters.length ? eaters.map((person) => person.name).join(", ") : "Belum dipilih"}
                  </span>
                </div>
                <strong className="item-amount">
                  {rupiah(
                    item.price * item.qty
                    + (bill.chargeMode === "PER_ITEM"
                      ? applyRate(item.price * item.qty, item.taxBp) + applyRate(item.price * item.qty, item.serviceBp)
                      : 0),
                  )}
                </strong>
                {isHost && !bill.locked && (
                  <div className="item-actions">
                    <button
                      className="icon-button"
                      type="button"
                      onClick={() => setDialog({ kind: "edit", item })}
                      aria-label={`Edit ${item.name}`}
                    >
                      <Icon name="edit" size={18} />
                    </button>
                    <button
                      className="icon-button"
                      type="button"
                      onClick={() => setDialog({ kind: "delete", item })}
                      aria-label={`Hapus ${item.name}`}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="inline-empty">Belum ada menu yang dicatat.</p>
      )}
      <Alert message={action.error} />
      {dialog && <ItemEditor bill={bill} dialog={dialog} close={() => setDialog(null)} />}
    </section>
  );
}

function SettlementPanel({ bill, mine }: { bill: BillDetailDto; mine: BillMemberShareDto }) {
  const router = useRouter();
  const action = useServerAction();
  const isHost = bill.viewerRole === "HOST";
  const host = bill.members.find((person) => person.role === "HOST");
  const participants = bill.members.filter((share) => share.role === "PESERTA" && share.total > 0);

  async function handleConfirm(memberId: string) {
    const result = await action.run(() => confirmPaymentAction({ billId: bill.id, memberId }));
    if (result) router.refresh();
  }

  async function handleClaim() {
    const result = await action.run(() => claimPaymentAction({ billId: bill.id }));
    if (result) router.refresh();
  }

  return (
    <section className="panel detail-panel" aria-labelledby="payments-title">
      <div className="panel-heading">
        <div>
          <h2 id="payments-title">{isHost ? "Pembayaran peserta" : "Pembayaran saya"}</h2>
          <p className="subtle">Catat status di sini setelah transfer dilakukan di luar Patungan.</p>
        </div>
      </div>
      {!bill.locked && (
        <p className="inline-empty">Host perlu mengunci pilihan item sebelum pembayaran bisa dicatat.</p>
      )}
      {isHost ? (
        participants.length > 0 ? (
          <ul className="item-list" role="list">
            {participants.map((share) => {
              const avatarTheme = getAvatarTheme(share.avatarColor);
              return (
                <li className="payment-row" key={share.id}>
                  <div className="member-row-identity">
                    <span
                      className="avatar avatar-sm"
                      style={{ background: avatarTheme.bg, color: avatarTheme.fg }}
                      aria-hidden="true"
                    >
                      {getInitials(share.name)}
                    </span>
                    <div className="item-name">
                      <strong>{share.name}</strong>
                      <StatusBadge status={share.status} />
                    </div>
                  </div>
                  <strong>{rupiah(share.total)}</strong>
                  {share.status === "MENUNGGU" && bill.locked && (
                    <button
                      className="button button-outline"
                      type="button"
                      disabled={action.pending}
                      onClick={() => handleConfirm(share.id)}
                    >
                      Konfirmasi {share.name}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="inline-empty">Belum ada bagian peserta yang perlu dibayar.</p>
        )
      ) : mine.total > 0 ? (
        <div className="own-payment">
          <div>
            <span className="subtle">Bayar ke {host?.name ?? "Host"}</span>
            <strong>{rupiah(mine.total)}</strong>
          </div>
          <StatusBadge status={mine.status} />
          {mine.status === "BELUM" && bill.locked && (
            <button
              className="button button-primary"
              type="button"
              disabled={action.pending}
              onClick={handleClaim}
            >
              Tandai sudah bayar <Icon name="check" size={18} />
            </button>
          )}
        </div>
      ) : (
        <p className="inline-empty">Kamu belum punya bagian pada tagihan ini.</p>
      )}
      <Alert message={action.error} />
    </section>
  );
}

export function BillDetailClient({
  bill,
  viewerId,
  settling = false,
}: {
  bill: BillDetailDto;
  viewerId: string;
  settling?: boolean;
}) {
  const router = useRouter();
  const action = useServerAction();
  const [chargesOpen, setChargesOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Sinkronisasi realtime untuk semua perubahan pada tagihan ini (peserta baru, item CRUD, pilihan, kunci, dan pelunasan).
  useRealtimeSync({
    channelName: `bill:${bill.id}`,
    broadcastChannel: `bill:${bill.id}`,
    tables: [
      { table: "bills", event: "*", filter: `id=eq.${bill.id}` },
      { table: "bill_members", event: "*", filter: `bill_id=eq.${bill.id}` },
      { table: "items", event: "*", filter: `bill_id=eq.${bill.id}` },
      { table: "item_eaters", event: "*" },
      { table: "profiles", event: "UPDATE" },
    ],
    onChange: () => router.refresh(),
  });

  const mine = bill.members.find((share) => share.id === viewerId);
  if (!mine) return null;

  const isHost = bill.viewerRole === "HOST";
  const base = `/bills/${bill.id}`;

  async function handleToggleLock() {
    const result = await action.run(() => setBillLockAction({ billId: bill.id, locked: !bill.locked }));
    if (result) router.refresh();
  }

  return (
    <>
      <div className="page-heading page-heading-actions bill-heading">
        <div>
          <div className="bill-meta">
            <span className="badge">{isHost ? "Host" : "Peserta"}</span>
            {billDate(bill.date)} · {bill.members.length} anggota
          </div>
          <h1>{bill.title}</h1>
        </div>
        {isHost && (
          <div className="bill-heading-actions">
            <button
              className="button button-outline"
              type="button"
              disabled={action.pending}
              onClick={handleToggleLock}
            >
              <Icon name="lock" size={18} /> {bill.locked ? "Buka pilihan" : "Kunci pilihan"}
            </button>
            <button
              className="button button-danger-outline"
              type="button"
              disabled={action.pending}
              onClick={() => setDeleteOpen(true)}
            >
              <Icon name="trash" size={17} /> Hapus tagihan
            </button>
          </div>
        )}
      </div>
      <Alert message={action.error} />
      <nav className="bill-tabs" aria-label="Bagian tagihan">
        <Link href={base} aria-current={settling ? undefined : "page"}>Item &amp; pembagian</Link>
        <Link href={`${base}/settle`} aria-current={settling ? "page" : undefined}>Pelunasan</Link>
      </nav>
      <div className="bill-detail-grid">
        <div className="bill-detail-main">
          {bill.locked && !settling && (
            <p className="lock-note">
              <Icon name="lock" size={17} /> Pilihan item sudah dikunci.{" "}
              <Link href={`${base}/settle`} className="inline-link">Lihat pelunasan</Link>
            </p>
          )}
          {settling ? <SettlementPanel bill={bill} mine={mine} /> : <MenuPanel bill={bill} viewerId={viewerId} />}
          {isHost && !settling && (
            <section className="panel detail-panel">
              <h2>Pembagian per anggota</h2>
              <ul className="item-list" role="list">
                {bill.members.map((share) => {
                  const avatarTheme = getAvatarTheme(share.avatarColor);
                  return (
                    <li className="payment-row" key={share.id}>
                      <div className="member-row-identity">
                        <span
                          className="avatar avatar-sm"
                          style={{ background: avatarTheme.bg, color: avatarTheme.fg }}
                          aria-hidden="true"
                        >
                          {getInitials(share.name)}
                        </span>
                        <div className="item-name">
                          <strong>{share.name}</strong>
                          <small>{share.role === "HOST" ? "Host" : "Peserta"}</small>
                        </div>
                      </div>
                      <strong>{rupiah(share.total)}</strong>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
        <aside className="bill-sidebar" aria-label="Ringkasan dan undangan">
          <TotalCard
            bill={bill}
            mine={mine}
            isHost={isHost}
            onEditCharges={() => setChargesOpen(true)}
          />
          {isHost && !settling && <InvitationCard code={bill.inviteCode} />}
        </aside>
      </div>
      {chargesOpen && <ChargesDialog bill={bill} close={() => setChargesOpen(false)} />}
      {deleteOpen && <DeleteBillDialog bill={bill} close={() => setDeleteOpen(false)} />}
    </>
  );
}
