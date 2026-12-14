"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { billDate, limits, paymentLabels, rupiah, summarizeBill, type Bill, type Item, type Member, type PaymentStatus } from "../../domain/bill";
import { invitePath } from "../../lib/auth/navigation";
import { chooseItem, deleteItem, saveItem, toggleLock, updatePayment } from "../../lib/demo/store";
import { Icon } from "../ui/icon";
import { Alert, DemoGate, EmptyState, useOperation } from "./workspace";

type Totals = ReturnType<typeof summarizeBill>;
type Share = Totals["members"][number];
type DialogState = { kind: "add" } | { kind: "edit" | "delete"; item: Item };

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
      <div className="dialog-header"><h2 id="dialog-title">{title}</h2><button className="icon-button" onClick={() => ref.current?.close()} aria-label="Tutup dialog"><Icon name="close" /></button></div>
      {children}
    </dialog>
  );
}

function ItemEditor({ bill, dialog, close }: { bill: Bill; dialog: DialogState; close: () => void }) {
  const action = useOperation();
  const item = dialog.kind === "add" ? undefined : dialog.item;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    action.run(async () => {
      if (dialog.kind === "delete") await deleteItem(bill.id, dialog.item.id);
      else await saveItem(bill.id, {
        name: String(fields.get("name") ?? ""),
        price: Number(fields.get("price")),
        qty: Number(fields.get("qty")),
        eaterIds: fields.getAll("eater").map(String),
      }, item);
      form.closest("dialog")?.close();
    });
  }

  const title = dialog.kind === "add" ? "Tambah item" : dialog.kind === "edit" ? "Edit item" : "Hapus item";
  return (
    <BillDialog title={title} close={close}>
      <form className="stack-form" onSubmit={submit}>
        {dialog.kind === "delete" ? <p className="subtle">Hapus {dialog.item.name} dari tagihan? Bagian anggota akan dihitung ulang.</p> : (
          <>
            <label htmlFor="item-name">Nama item</label>
            <input id="item-name" name="name" defaultValue={item?.name} placeholder="Ayam bakar" maxLength={64} required />
            <div className="form-columns">
              <div><label htmlFor="item-price">Harga satuan (Rp)</label><input id="item-price" name="price" type="number" inputMode="numeric" min="1" max={limits.price} step="1" defaultValue={item?.price} required /></div>
              <div><label htmlFor="item-qty">Jumlah</label><input id="item-qty" name="qty" type="number" inputMode="numeric" min="1" max={limits.qty} step="1" defaultValue={item?.qty ?? 1} required /></div>
            </div>
            <fieldset className="member-picker">
              <legend>Siapa yang ikut makan?</legend>
              {bill.members.map((member) => (
                <label className="check-label" key={member.id}><input name="eater" type="checkbox" value={member.id} defaultChecked={item?.eaterIds.includes(member.id)} />{member.name}</label>
              ))}
            </fieldset>
          </>
        )}
        <Alert message={action.error} />
        <button type="submit" className="button button-primary" disabled={action.pending}>
          {dialog.kind === "delete" ? "Hapus item" : "Simpan item"} <Icon name={dialog.kind === "delete" ? "trash" : "check"} size={17} />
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
  const link = useRef<HTMLAnchorElement>(null);
  const action = useOperation();
  const origin = useSyncExternalStore(noSubscriptions, browserOrigin, emptyOrigin);
  const path = invitePath(code);

  function copy() {
    action.run(async () => {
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
        }
      }
    });
  }

  return (
    <section className="panel sidebar-card">
      <span className="icon-tile"><Icon name="link" size={21} /></span>
      <h2>Undang peserta</h2>
      <p className="subtle">Tautan demo berlaku di browser ini, termasuk di tab lain.</p>
      <Link className="invite-link" ref={link} href={path}>{origin}{path} <Icon name="diagonal" size={17} /></Link>
      <div className="invitation-actions">
        <button className="button button-outline" onClick={copy} disabled={action.pending}>{copied ? "Tautan tersalin" : "Salin tautan"}</button>
      </div>
      <span className="sr-only" role="status">{copied ? "Tautan undangan disalin." : ""}</span>
      {manual && <p className="subtle" role="status">Salin tautan yang dipilih untuk dibagikan.</p>}
      <Alert message={action.error} />
    </section>
  );
}

function TotalCard({ bill, totals, mine, host }: { bill: Bill; totals: Totals; mine: Share; host: boolean }) {
  const amount = host ? totals : mine;
  return (
    <section className="panel sidebar-card total-card">
      <h2>{host ? "Ringkasan tagihan" : "Bagian saya"}</h2>
      <dl>
        <div><dt>Subtotal</dt><dd>{rupiah(amount.subtotal)}</dd></div>
        <div><dt>Pajak ({bill.taxBp / 100}%)</dt><dd>{rupiah(amount.tax)}</dd></div>
        <div><dt>Layanan ({bill.serviceBp / 100}%)</dt><dd>{rupiah(amount.service)}</dd></div>
        <div className="grand-total"><dt>Total</dt><dd>{rupiah(amount.total)}</dd></div>
      </dl>
      {host && totals.unassigned > 0 && <p className="subtle">Subtotal item yang belum dipilih: {rupiah(totals.unassigned)}</p>}
    </section>
  );
}

function MenuPanel({ bill, member }: { bill: Bill; member: Member }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [choice, setChoice] = useState<{ itemId: string; included: boolean } | null>(null);
  const action = useOperation();
  const isHost = member.role === "HOST";

  function pickItem(itemId: string, included: boolean) {
    setChoice({ itemId, included });
    action.run(async () => {
      try { await chooseItem(bill.id, itemId, included); }
      finally { setChoice(null); }
    });
  }

  return (
    <section className="panel detail-panel" aria-labelledby="items-title">
      <div className="panel-heading">
        <div><h2 id="items-title">Item tagihan</h2><p className="subtle">{isHost ? "Kelola menu dan tentukan siapa yang berbagi tiap item." : "Centang item yang kamu makan atau bagi dengan teman."}</p></div>
        {isHost && !bill.locked && <button className="button button-primary" onClick={() => setDialog({ kind: "add" })}><Icon name="plus" /> Tambah item</button>}
      </div>
      {bill.items.length ? (
        <ul className="item-list" role="list">
          {bill.items.map((item) => {
            const selected = choice?.itemId === item.id ? choice.included : item.eaterIds.includes(member.id);
            const eaters = bill.members.filter((person) => item.eaterIds.includes(person.id));
            return (
              <li className={`item-row${selected && !isHost ? " item-selected" : ""}`} key={item.id}>
                {!isHost && <label className="item-check"><input type="checkbox" checked={selected} disabled={bill.locked || action.pending} aria-label={`Pilih ${item.name}`} onChange={(event) => pickItem(item.id, event.target.checked)} /></label>}
                <div className="item-name">
                  <strong>{item.name}</strong>
                  <small>{item.qty} × {rupiah(item.price)}</small>
                  <span className="eater-label">{eaters.length ? eaters.map((person) => person.name).join(", ") : "Belum dipilih"}</span>
                </div>
                <strong className="item-amount">{rupiah(item.price * item.qty)}</strong>
                {isHost && !bill.locked && (
                  <div className="item-actions">
                    <button className="icon-button" onClick={() => setDialog({ kind: "edit", item })} aria-label={`Edit ${item.name}`}><Icon name="edit" size={18} /></button>
                    <button className="icon-button" onClick={() => setDialog({ kind: "delete", item })} aria-label={`Hapus ${item.name}`}><Icon name="trash" size={18} /></button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="inline-empty">Belum ada menu yang dicatat.</p>}
      <Alert message={action.error} />
      {dialog && <ItemEditor bill={bill} dialog={dialog} close={() => setDialog(null)} />}
    </section>
  );
}

function SettlementPanel({ bill, totals, member }: { bill: Bill; totals: Totals; member: Member }) {
  const action = useOperation();
  const host = bill.members.find((person) => person.role === "HOST");
  const mine = totals.members.find((share) => share.id === member.id);
  const participants = totals.members.filter((share) => share.role === "PESERTA" && share.total > 0);

  return (
    <section className="panel detail-panel" aria-labelledby="payments-title">
      <div className="panel-heading">
        <div><h2 id="payments-title">{member.role === "HOST" ? "Pembayaran peserta" : "Pembayaran saya"}</h2><p className="subtle">Catat status di sini setelah transfer dilakukan di luar Patungan.</p></div>
      </div>
      {!bill.locked && <p className="inline-empty">Host perlu mengunci pilihan item sebelum pembayaran bisa dicatat.</p>}
      {member.role === "HOST" ? (
        participants.length > 0 ? <ul className="item-list" role="list">
          {participants.map((share) => (
            <li className="payment-row" key={share.id}>
              <div className="item-name"><strong>{share.name}</strong><StatusBadge status={share.status} /></div>
              <strong>{rupiah(share.total)}</strong>
              {share.status === "MENUNGGU" && bill.locked && <button className="button button-outline" disabled={action.pending} onClick={() => action.run(() => updatePayment(bill.id, share.id))}>Konfirmasi {share.name}</button>}
            </li>
          ))}
        </ul> : <p className="inline-empty">Belum ada bagian peserta yang perlu dibayar.</p>
      ) : (
        mine && mine.total > 0 ? (
          <div className="own-payment">
            <div><span className="subtle">Bayar ke {host?.name ?? "Host"}</span><strong>{rupiah(mine.total)}</strong></div>
            <StatusBadge status={mine.status} />
            {mine.status === "BELUM" && bill.locked && <button className="button button-primary" disabled={action.pending} onClick={() => action.run(() => updatePayment(bill.id))}>Tandai sudah bayar <Icon name="check" size={18} /></button>}
          </div>
        ) : <p className="inline-empty">Kamu belum punya bagian pada tagihan ini.</p>
      )}
      <Alert message={action.error} />
    </section>
  );
}

function BillDetail({ bill, member, settling }: { bill: Bill; member: Member; settling: boolean }) {
  const action = useOperation();
  const totals = summarizeBill(bill);
  const mine = totals.members.find((share) => share.id === member.id);
  if (!mine) return null;
  const isHost = member.role === "HOST";
  const base = `/bills/${bill.id}`;

  return (
    <>
      <Link className="text-link breadcrumb" href="/bills"><Icon name="back" size={16} /> Tagihan saya</Link>
      <div className="page-heading page-heading-actions bill-heading">
        <div>
          <div className="bill-meta"><span className="badge">{isHost ? "Host" : "Peserta"}</span>{billDate(bill.date)} · {bill.members.length} anggota</div>
          <h1>{bill.title}</h1>
        </div>
        {isHost && <button className="button button-outline" disabled={action.pending} onClick={() => action.run(() => toggleLock(bill.id))}><Icon name="lock" size={18} /> {bill.locked ? "Buka pilihan" : "Kunci pilihan"}</button>}
      </div>
      <Alert message={action.error} />
      <nav className="bill-tabs" aria-label="Bagian tagihan">
        <Link href={base} aria-current={settling ? undefined : "page"}>Item &amp; pembagian</Link>
        <Link href={`${base}/settle`} aria-current={settling ? "page" : undefined}>Pelunasan</Link>
      </nav>
      <div className="bill-detail-grid">
        <div className="bill-detail-main">
          {bill.locked && !settling && <p className="lock-note"><Icon name="lock" size={17} /> Pilihan item sudah dikunci. <Link href={`${base}/settle`} className="inline-link">Lihat pelunasan</Link></p>}
          {settling ? <SettlementPanel bill={bill} totals={totals} member={member} /> : <MenuPanel bill={bill} member={member} />}
          {isHost && !settling && <section className="panel detail-panel">
            <h2>Pembagian per anggota</h2>
            <ul className="item-list" role="list">
              {totals.members.map((share) => <li className="payment-row" key={share.id}><div className="item-name"><strong>{share.name}</strong><small>{share.role === "HOST" ? "Host" : "Peserta"}</small></div><strong>{rupiah(share.total)}</strong></li>)}
            </ul>
          </section>}
        </div>
        <aside className="bill-sidebar" aria-label="Ringkasan dan undangan">
          <TotalCard bill={bill} totals={totals} mine={mine} host={isHost} />
          {isHost && !settling && <InvitationCard code={bill.inviteCode} />}
        </aside>
      </div>
    </>
  );
}

export function BillScreen({ billId, settling = false }: { billId: string; settling?: boolean }) {
  return (
    <DemoGate title="Buka tagihan dengan profil demo">
      {({ profile, store }) => {
        const bill = store.bills.find((candidate) => candidate.id === billId);
        const member = bill?.members.find((person) => person.id === profile.id);
        return bill && member ? <BillDetail bill={bill} member={member} settling={settling} /> : (
          <EmptyState title="Tagihan tidak tersedia">
            <p>Masuk dengan profil anggota atau gunakan kode undangan yang diberikan Host.</p>
            <Link className="button button-outline" href="/join">Masukkan kode undangan</Link>
          </EmptyState>
        );
      }}
    </DemoGate>
  );
}
