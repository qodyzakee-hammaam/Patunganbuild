"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { billDate, paymentLabels, rupiah, summarizeBill, type Profile } from "../../domain/bill";
import { afterSignIn, invitePath, inviteQuery, normalizeInviteCode } from "../../lib/auth/navigation";
import {
  createBill, demoMessage, enterDemo, isGoogleDemoProfile, joinBill, logoutGoogleDemo, notificationsFor, sampleHost, sampleParticipant, selectDemoProfile, signOutDemo, useDemo,
} from "../../lib/demo/store";
import { Icon } from "../ui/icon";
import { NotificationCenter } from "./notifications";

export function useOperation() {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => void | Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(demoMessage(failure)); }
    finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { run, pending, error };
}

export function Alert({ message }: { message: string }) {
  return message ? <p className="error-message" role="alert">{message}</p> : null;
}

export function WorkspaceNav() {
  const { profile, store } = useDemo();
  const router = useRouter();
  const action = useOperation();
  return (
    <div className="workspace-nav-right">
      <nav aria-label="Navigasi tagihan">
        <Link className="text-link" href="/bills">Tagihan</Link>
        <Link className="text-link" href="/join">Gabung</Link>
      </nav>
      {profile && store ? (
        <div className="nav-profile">
          <NotificationCenter key={profile.id} entries={notificationsFor(store, profile.id)} />
          <span className="avatar" title={profile.name} aria-hidden="true">{profile.name.slice(0, 1).toUpperCase()}</span>
          <button className="text-link" disabled={action.pending} onClick={() => action.run(async () => {
            if (isGoogleDemoProfile(profile)) await logoutGoogleDemo();
            signOutDemo();
            router.push("/bills");
          })}>Keluar</button>
        </div>
      ) : <Link className="button button-outline" href="/login">Masuk</Link>}
      <Alert message={action.error} />
    </div>
  );
}

function DemoChoices({ onSelect }: { onSelect?: () => void }) {
  const action = useOperation();
  function pick(profile: Profile) {
    action.run(() => { selectDemoProfile(profile); onSelect?.(); });
  }

  return (
    <div>
      <div className="demo-choices">
        <button className="button button-primary" disabled={action.pending} onClick={() => pick(sampleHost)}>Coba sebagai Host <Icon name="arrow" size={17} /></button>
        <button className="button button-outline" disabled={action.pending} onClick={() => pick(sampleParticipant)}>Coba sebagai Peserta</button>
      </div>
      <Alert message={action.error} />
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty-state panel">
      <span className="icon-tile"><Icon name="receipt" size={25} /></span>
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export function DemoGate({ title = "Pilih profil demo", children }: {
  title?: string;
  children: (data: { profile: Profile; store: NonNullable<ReturnType<typeof useDemo>["store"]> }) => ReactNode;
}) {
  const { profile, store, loading, unavailable } = useDemo();
  if (loading) return <p className="subtle" role="status">Memuat demo…</p>;
  if (unavailable || !store) return <EmptyState title="Penyimpanan demo tidak tersedia"><p>Periksa izin penyimpanan browser, lalu muat ulang halaman.</p></EmptyState>;
  if (!profile) return (
    <EmptyState title={title}>
      <p>Gunakan profil demo untuk mencoba pembagian tagihan. Data tersimpan di browser ini.</p>
      <DemoChoices />
      <Link className="text-link" href="/register">Buat profil demo sendiri <Icon name="arrow" size={17} /></Link>
    </EmptyState>
  );
  return children({ profile, store });
}

function AuthForm({ register }: { register: boolean }) {
  const router = useRouter();
  const search = useSearchParams();
  const invite = normalizeInviteCode(search.get("undangan"));
  const target = afterSignIn(invite);
  const query = inviteQuery(invite);
  const google = search.get("google");
  const googleError = google === "unavailable" ? "Login Google belum dikonfigurasi untuk Patungan." :
    google === "failed" ? "Login Google belum berhasil. Coba lagi." : "";
  const action = useOperation();
  const navigation = () => invite ? router.replace(target) : router.push(target);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "");
    action.run(async () => { await enterDemo(name, register); navigation(); });
  }

  return (
    <div className="form-stage">
      <div className="form-intro">
        <Link className="text-link" href="/"><Icon name="back" size={17} /> Beranda</Link>
        <h1>{register ? "Daftar ke Patungan." : "Masuk ke Patungan."}</h1>
        <p>{invite ? "Masuk untuk melihat tagihan yang dibagikan lewat undanganmu." : "Lanjutkan dengan akun Google atau gunakan profil demo di browser ini."}</p>
      </div>
      <div className="panel auth-panel">
        <form action="/auth/google" method="post">
          <input type="hidden" name="intent" value={register ? "register" : "login"} />
          <input type="hidden" name="undangan" value={invite} />
          <button type="submit" className="google-button">
            <Image src="/google-g.png" alt="" width={20} height={20} />
            {register ? "Daftar dengan Google" : "Masuk dengan Google"}
          </button>
        </form>
        <Alert message={googleError} />
        <p className="subtle">{register ? "Sudah punya akun?" : "Belum punya akun?"} <Link className="inline-link" href={`${register ? "/login" : "/register"}${query}`}>{register ? "Masuk" : "Daftar"}</Link></p>
        <div className="auth-divider"><span>Profil demo</span></div>
        <form className="stack-form" onSubmit={submit}>
          <label htmlFor="alias">Nama demo</label>
          <input id="alias" name="name" autoComplete="off" placeholder="Misalnya Sinta" maxLength={40} required />
          <Alert message={action.error} />
          <button className="button button-primary" disabled={action.pending} type="submit">
            {register ? "Buat profil demo" : "Masuk ke demo"} <Icon name="arrow" />
          </button>
        </form>
        <DemoChoices onSelect={navigation} />
      </div>
    </div>
  );
}

export function DemoAuth({ register = false }: { register?: boolean }) {
  return <Suspense fallback={<p role="status">Memuat formulir…</p>}><AuthForm register={register} /></Suspense>;
}

export function BillsIndex() {
  return (
    <DemoGate title="Coba Patungan">
      {({ store, profile }) => {
        const bills = store.bills.filter((bill) => bill.members.some((member) => member.id === profile.id));
        return (
          <>
            <div className="page-heading page-heading-actions">
              <div><h1>Tagihan saya</h1><p>Buat tagihan baru atau lanjutkan pembagian yang sedang berjalan.</p></div>
              <Link className="button button-primary" href="/bills/new"><Icon name="plus" /> Buat tagihan</Link>
            </div>
            {bills.length ? (
              <ul className="bill-cards" role="list">
                {bills.map((bill) => {
                  const totals = summarizeBill(bill);
                  const role = bill.members.find((member) => member.id === profile.id)?.role;
                  const mine = totals.members.find((member) => member.id === profile.id);
                  return (
                    <li key={bill.id}>
                      <Link className="panel bill-card" href={`/bills/${bill.id}`}>
                        <div className="bill-card-top"><span className="icon-tile"><Icon name="receipt" size={23} /></span><span className="badge">{role === "HOST" ? "Host" : "Peserta"}</span></div>
                        <h2>{bill.title}</h2>
                        <p>{billDate(bill.date)} · {bill.members.length} anggota</p>
                        <div className="bill-card-bottom">
                          <div><small>{role === "HOST" ? "Total tagihan" : "Bagian saya"}</small><strong>{rupiah(role === "HOST" ? totals.total : mine?.total ?? 0)}</strong></div>
                          <span className="bill-card-arrow"><Icon name="diagonal" size={19} /></span>
                        </div>
                        {role === "PESERTA" && mine && <span className={`badge badge-${mine.status.toLowerCase()}`}>{paymentLabels[mine.status]}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <div className="panel empty-state"><h2>Belum ada tagihan</h2><p>Buat tagihan sebagai Host atau gabung lewat undangan.</p><Link className="button button-outline" href="/join">Gabung tagihan <Icon name="arrow" size={17} /></Link></div>}
          </>
        );
      }}
    </DemoGate>
  );
}

function BillForm() {
  const router = useRouter();
  const action = useOperation();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    action.run(async () => {
      const id = await createBill({
        title: String(form.get("title") ?? ""),
        date: String(form.get("date") ?? ""),
        taxBp: Math.round(Number(form.get("tax")) * 100),
        serviceBp: Math.round(Number(form.get("service")) * 100),
      });
      router.push(`/bills/${id}`);
    });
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
        <input id="bill-date" name="date" type="date" required />
        <div className="form-columns">
          <div><label htmlFor="bill-tax">Pajak (%)</label><input id="bill-tax" name="tax" type="number" min="0" max="100" step=".01" defaultValue="0" /></div>
          <div><label htmlFor="bill-service">Layanan (%)</label><input id="bill-service" name="service" type="number" min="0" max="100" step=".01" defaultValue="0" /></div>
        </div>
        <Alert message={action.error} />
        <button type="submit" className="button button-primary" disabled={action.pending}>Simpan tagihan <Icon name="arrow" /></button>
      </form>
    </div>
  );
}

export function NewBill() {
  return <DemoGate title="Buat tagihan dengan profil demo">{() => <BillForm />}</DemoGate>;
}

export function JoinCode() {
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
        <input id="join-code" name="code" pattern="[A-Za-z0-9]{6,12}" maxLength={12} autoComplete="off" autoCapitalize="characters" placeholder="MEJA08" required aria-describedby="join-hint" />
        <p className="subtle" id="join-hint">Untuk mencoba undangan contoh, gunakan MEJA08.</p>
        <button className="button button-primary" type="submit">Lihat undangan <Icon name="arrow" /></button>
      </form>
    </div>
  );
}

function InvitationLogin({ code }: { code: string }) {
  const router = useRouter();
  const login = `/login${inviteQuery(code)}`;
  useEffect(() => { router.replace(login); }, [login, router]);
  return <p role="status">Membuka halaman masuk… <Link className="inline-link" href={login}>Masuk ke Patungan</Link></p>;
}

export function Invitation({ code }: { code: string }) {
  const { profile, store, loading, unavailable } = useDemo();
  const router = useRouter();
  const action = useOperation();
  if (loading) return <p role="status">Memuat undangan…</p>;
  if (unavailable || !store) return <EmptyState title="Penyimpanan demo tidak tersedia"><p>Periksa izin penyimpanan browser, lalu muat ulang halaman.</p></EmptyState>;
  if (!profile) return <InvitationLogin code={code} />;
  const bill = store.bills.find((entry) => entry.inviteCode === code);
  if (!bill) return (
    <EmptyState title="Undangan tidak ditemukan">
      <p>Periksa kode undangan. Tagihan demo tersedia di browser tempat tagihan dibuat.</p>
      <Link className="button button-outline" href="/join">Masukkan kode lain</Link>
    </EmptyState>
  );
  const host = bill.members.find((member) => member.role === "HOST");
  const membership = bill.members.find((member) => member.id === profile.id);
  return (
    <div className="form-stage">
      <div className="form-intro"><Link className="text-link" href="/join"><Icon name="back" size={17} /> Kode undangan</Link><h1>Undangan tagihan.</h1><p>{host?.name ?? "Host"} mengundangmu untuk memilih pesanan di tagihan ini.</p></div>
      <div className="panel auth-panel invitation">
        <span className="icon-tile"><Icon name="people" size={24} /></span>
        <h2>{bill.title}</h2>
        <p className="subtle">{billDate(bill.date)} · {bill.members.length} anggota</p>
        {membership ? <Link className="button button-primary" href={`/bills/${bill.id}`}>Buka tagihan <Icon name="arrow" /></Link> :
          bill.locked ? <p className="subtle">Host sudah mengunci pilihan. Hubungi Host untuk bergabung.</p> :
            <button className="button button-primary" disabled={action.pending} onClick={() => action.run(async () => router.push(`/bills/${await joinBill(code)}`))}>Gabung sebagai {profile.name} <Icon name="arrow" /></button>}
        <Alert message={action.error} />
      </div>
    </div>
  );
}
