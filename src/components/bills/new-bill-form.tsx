"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { limits } from "../../domain/bill";
import { createBillAction } from "../../server/actions/bills";
import type { ChargeMode } from "../../types/bill";
import { Icon } from "../ui/icon";
import { Alert, useServerAction } from "./ui-feedback";

const taxPresets = ["0", "10", "11"] as const;
const servicePresets = ["0", "5", "10"] as const;

const modeOptions: {
  id: ChargeMode;
  title: string;
  description: string;
  icon: "receipt" | "split";
}[] = [
  {
    id: "BILL",
    title: "Keseluruhan tagihan",
    description: "Satu tarif pajak & layanan berlaku merata untuk semua menu.",
    icon: "receipt",
  },
  {
    id: "PER_ITEM",
    title: "Per makanan / minuman",
    description: "Atur pajak & layanan sendiri di tiap item (cocok untuk tarif berbeda).",
    icon: "split",
  },
];

export function NewBillForm({ defaultDate }: { defaultDate: string }) {
  const router = useRouter();
  const action = useServerAction();
  const [chargeMode, setChargeMode] = useState<ChargeMode>("BILL");
  const [taxText, setTaxText] = useState("0");
  const [serviceText, setServiceText] = useState("0");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const created = await action.run(() =>
      createBillAction({
        title: String(form.get("title") ?? ""),
        date: String(form.get("date") ?? ""),
        chargeMode,
        taxPercent: chargeMode === "BILL" ? Number(taxText || 0) : 0,
        servicePercent: chargeMode === "BILL" ? Number(serviceText || 0) : 0,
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
        <p>Isi detail makan bareng dan pilih cara hitung pajak sesuai strukmu. Menu dan undangan bisa langsung diatur setelah tagihan dibuat.</p>
      </div>

      <form className="panel stack-form form-panel" onSubmit={submit}>
        <label htmlFor="bill-title">Nama tagihan</label>
        <input id="bill-title" name="title" placeholder="Makan malam bareng" maxLength={72} disabled={action.pending} required />

        <label htmlFor="bill-date">Tanggal</label>
        <input id="bill-date" name="date" type="date" defaultValue={defaultDate} disabled={action.pending} required />

        <fieldset className="charge-mode-fieldset">
          <legend>Cara hitung pajak &amp; layanan</legend>
          <div className="charge-mode-grid" role="radiogroup" aria-label="Pilih cara hitung pajak dan layanan">
            {modeOptions.map((option) => {
              const active = chargeMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={action.pending}
                  className={`charge-mode-card${active ? " charge-mode-card-active" : ""}`}
                  onClick={() => setChargeMode(option.id)}
                >
                  <div className="charge-mode-top">
                    <span className="icon-tile">
                      <Icon name={option.icon} size={19} />
                    </span>
                    <span className="charge-mode-check" aria-hidden="true">
                      {active && <Icon name="check" size={14} />}
                    </span>
                  </div>
                  <strong>{option.title}</strong>
                  <span>{option.description}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {chargeMode === "BILL" ? (
          <div className="charge-config-box">
            <div className="form-columns">
              <div>
                <label htmlFor="bill-tax">Pajak (%)</label>
                <input
                  id="bill-tax"
                  name="tax"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={limits.percent}
                  step="0.01"
                  value={taxText}
                  onChange={(event) => setTaxText(event.target.value)}
                  disabled={action.pending}
                />
                <div className="rate-presets" role="group" aria-label="Pilihan cepat pajak">
                  {taxPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`rate-chip${Number(taxText) === Number(preset) ? " rate-chip-active" : ""}`}
                      disabled={action.pending}
                      onClick={() => setTaxText(preset)}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="bill-service">Layanan (%)</label>
                <input
                  id="bill-service"
                  name="service"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={limits.percent}
                  step="0.01"
                  value={serviceText}
                  onChange={(event) => setServiceText(event.target.value)}
                  disabled={action.pending}
                />
                <div className="rate-presets" role="group" aria-label="Pilihan cepat layanan">
                  {servicePresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`rate-chip${Number(serviceText) === Number(preset) ? " rate-chip-active" : ""}`}
                      disabled={action.pending}
                      onClick={() => setServiceText(preset)}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <p className="subtle charge-config-hint">
              Bisa tetap 0% dulu dan diubah lagi kapan saja di dalam halaman tagihan sebelum dikunci.
            </p>
          </div>
        ) : (
          <div className="charge-mode-info" role="note">
            <Icon name="split" size={18} />
            <div>
              <strong>Pajak diatur di tiap makanan/minuman</strong>
              <p className="subtle">
                Saat kamu menambah menu nanti, tiap item punya kolom pajak &amp; layanan sendiri (misalnya makanan 10%, air mineral 0%).
              </p>
            </div>
          </div>
        )}

        <Alert message={action.error} />

        <button type="submit" className="button button-primary" disabled={action.pending}>
          {action.pending ? "Menyimpan…" : "Simpan tagihan"} <Icon name="arrow" />
        </button>
      </form>
    </div>
  );
}
