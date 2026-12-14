"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { createBillAction } from "../../server/actions/bills";
import { Icon } from "../ui/icon";
import { Alert, useServerAction } from "./ui-feedback";

export function NewBillForm({ defaultDate }: { defaultDate: string }) {
  const router = useRouter();
  const action = useServerAction();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const created = await action.run(() =>
      createBillAction({
        title: String(form.get("title") ?? ""),
        date: String(form.get("date") ?? ""),
        taxPercent: Number(form.get("tax") || 0),
        servicePercent: Number(form.get("service") || 0),
      }),
    );
    if (created) {
      router.push(`/bills/${created.id}`);
      router.refresh();
    }
  }

  return (
    <div className="form-stage">
      <div className="form-intro">
        <Link className="text-link" href="/bills"><Icon name="back" size={17} /> Tagihan saya</Link>
        <h1>Buat tagihan.</h1>
        <p>Isi detail dari struk. Kamu bisa menambahkan item dan mengundang peserta setelah tagihan dibuat.</p>
      </div>
      <form className="panel stack-form form-panel" onSubmit={submit}>
        <label htmlFor="bill-title">Nama tagihan</label>
        <input id="bill-title" name="title" placeholder="Makan malam bareng" maxLength={72} required />
        <label htmlFor="bill-date">Tanggal</label>
        <input id="bill-date" name="date" type="date" defaultValue={defaultDate} required />
        <div className="form-columns">
          <div>
            <label htmlFor="bill-tax">Pajak (%)</label>
            <input id="bill-tax" name="tax" type="number" min="0" max="100" step=".01" defaultValue="0" />
          </div>
          <div>
            <label htmlFor="bill-service">Layanan (%)</label>
            <input id="bill-service" name="service" type="number" min="0" max="100" step=".01" defaultValue="0" />
          </div>
        </div>
        <Alert message={action.error} />
        <button type="submit" className="button button-primary" disabled={action.pending}>
          {action.pending ? "Menyimpan…" : "Simpan tagihan"} <Icon name="arrow" />
        </button>
      </form>
    </div>
  );
}
