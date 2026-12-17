"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { billDate } from "../../domain/bill";
import { invitePath, normalizeInviteCode } from "../../lib/auth/navigation";
import { broadcastBillUpdated } from "../../lib/supabase/realtime";
import { joinBillAction } from "../../server/actions/members";
import type { InvitationPreviewDto } from "../../types/bill";
import { Icon } from "../ui/icon";
import { Alert, useServerAction } from "./ui-feedback";

export function JoinCodeForm() {
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const code = normalizeInviteCode(data.get("code"));
    if (code) router.push(invitePath(code));
  }

  return (
    <div className="form-stage">
      <div className="form-intro">
        <Link className="text-link" href="/bills"><Icon name="back" size={17} /> Tagihan saya</Link>
        <h1>Gabung tagihan.</h1>
        <p>Masukkan kode dari Host untuk melihat tagihan dan memilih item pesananmu.</p>
      </div>
      <form className="panel stack-form form-panel" onSubmit={submit}>
        <label htmlFor="join-code">Kode undangan</label>
        <input
          id="join-code"
          name="code"
          pattern="[A-Za-z0-9]{6,12}"
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="Contoh: MEJA08"
          required
          aria-describedby="join-hint"
        />
        <p className="subtle" id="join-hint">Masukkan 6–12 huruf atau angka dari Host.</p>
        <button className="button button-primary" type="submit">Lihat undangan <Icon name="arrow" /></button>
      </form>
    </div>
  );
}

export function InvitationClient({
  preview,
  userName,
  code,
}: {
  preview: InvitationPreviewDto;
  userName: string;
  code: string;
}) {
  const router = useRouter();
  const action = useServerAction();

  async function handleJoin() {
    const joined = await action.run(() => joinBillAction({ code }));
    if (joined) {
      if (!joined.alreadyMember) {
        void broadcastBillUpdated(joined.billId);
      }
      router.push(`/bills/${joined.billId}`);
      router.refresh();
    }
  }

  return (
    <div className="form-stage">
      <div className="form-intro">
        <Link className="text-link" href="/join"><Icon name="back" size={17} /> Kode undangan</Link>
        <h1>Undangan tagihan.</h1>
        <p>{preview.hostName} mengundangmu untuk memilih pesanan di tagihan ini.</p>
      </div>
      <div className="panel auth-panel invitation">
        <span className="icon-tile"><Icon name="people" size={24} /></span>
        <h2>{preview.title}</h2>
        <p className="subtle">{billDate(preview.date)} · {preview.memberCount} anggota</p>
        {preview.alreadyMember ? (
          <Link className="button button-primary" href={`/bills/${preview.billId}`}>
            Buka tagihan <Icon name="arrow" />
          </Link>
        ) : preview.locked ? (
          <p className="subtle">Host sudah mengunci pilihan. Hubungi Host untuk bergabung.</p>
        ) : (
          <button className="button button-primary" type="button" disabled={action.pending} onClick={handleJoin}>
            {action.pending ? "Bergabung…" : `Gabung sebagai ${userName}`} <Icon name="arrow" />
          </button>
        )}
        <Alert message={action.error} />
      </div>
    </div>
  );
}
