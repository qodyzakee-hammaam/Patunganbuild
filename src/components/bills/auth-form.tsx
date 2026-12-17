"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, type FormEvent } from "react";
import { afterSignIn, inviteQuery, normalizeInviteCode } from "../../lib/auth/navigation";
import { notifyAuthChanged, useAuthTabSync } from "../../lib/supabase/realtime";
import { loginWithEmailAction, registerWithEmailAction } from "../../server/actions/auth";
import { Icon } from "../ui/icon";
import { Alert } from "./ui-feedback";

const highlights = [
  { icon: "receipt", text: "Catat menu dari struk dan bagikan kode undangan ke meja." },
  { icon: "people", text: "Tiap peserta memilih pesanannya sendiri tanpa saling timpa." },
  { icon: "wallet", text: "Pajak, layanan, dan status pelunasan dihitung otomatis." },
] as const;

function AuthFormInner({ register }: { register: boolean }) {
  const router = useRouter();
  const search = useSearchParams();
  const invite = normalizeInviteCode(search.get("undangan"));
  const query = inviteQuery(invite);
  const google = search.get("google");
  const googleError = google === "unavailable"
    ? "Login Google belum dikonfigurasi untuk Patungan."
    : google === "failed"
      ? "Login Google belum berhasil. Coba lagi."
      : "";

  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isBusy = pending || googlePending;

  useAuthTabSync((event) => {
    if (event === "login") {
      router.replace(afterSignIn(invite));
      router.refresh();
    }
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || googlePending) return;
    busy.current = true;
    setPending(true);
    setError("");
    setNotice("");

    const form = new FormData(event.currentTarget);
    try {
      if (register) {
        const result = await registerWithEmailAction({
          name: String(form.get("name") ?? ""),
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
          inviteCode: invite || undefined,
        });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        if (result.data.needsConfirmation) {
          setNotice(result.data.message ?? "Periksa email kamu untuk konfirmasi akun.");
          return;
        }
        notifyAuthChanged("login");
        router.replace(result.data.redirectTo ?? "/bills");
        router.refresh();
      } else {
        const result = await loginWithEmailAction({
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
          inviteCode: invite || undefined,
        });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        notifyAuthChanged("login");
        router.replace(result.data.redirectTo);
        router.refresh();
      }
    } catch {
      setError("Koneksi gagal. Periksa jaringan lalu coba lagi.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <div className="auth-stage">
      <div className="auth-intro">
        {invite && (
          <span className="auth-invite-pill">
            <Icon name="link" size={15} /> Undangan: {invite}
          </span>
        )}
        <h1>
          {register ? (
            <>Buat akun <em>Patungan.</em></>
          ) : (
            <>Masuk ke <em>Patungan.</em></>
          )}
        </h1>
        <p>
          {invite
            ? "Masuk atau daftar untuk langsung bergabung dan memilih pesananmu di tagihan ini."
            : register
              ? "Satu akun untuk jadi Host yang menyusun tagihan, atau Peserta yang ikut patungan."
              : "Lanjutkan pembagian tagihan dan pantau status pelunasan teman-temanmu."}
        </p>
        <ul className="auth-highlights" role="list">
          {highlights.map((item) => (
            <li key={item.icon}>
              <span className="icon-tile"><Icon name={item.icon} size={18} /></span>
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <section className="auth-card" aria-label={register ? "Formulir pendaftaran" : "Formulir masuk"}>
        <nav className="auth-tabs" aria-label="Pilih mode akun">
          <Link className="auth-tab" href={`/login${query}`} aria-current={register ? undefined : "page"}>
            Masuk
          </Link>
          <Link className="auth-tab" href={`/register${query}`} aria-current={register ? "page" : undefined}>
            Daftar
          </Link>
        </nav>

        <form
          action="/auth/google"
          method="post"
          onSubmit={() => {
            setError("");
            setGooglePending(true);
          }}
        >
          <input type="hidden" name="intent" value={register ? "register" : "login"} />
          <input type="hidden" name="undangan" value={invite} />
          <button type="submit" className="auth-google" disabled={isBusy}>
            {googlePending ? (
              <span className="auth-spinner" aria-hidden="true" />
            ) : (
              <Image src="/google-g.png" alt="" width={20} height={20} />
            )}
            <span>
              {googlePending
                ? "Menghubungkan ke Google…"
                : register
                  ? "Daftar dengan Google"
                  : "Masuk dengan Google"}
            </span>
          </button>
        </form>
        <Alert message={googleError} />

        <div className="auth-divider"><span>atau dengan email</span></div>

        <form className="auth-form" onSubmit={submit}>
          {register && (
            <div className="auth-field">
              <label htmlFor="auth-name">Nama lengkap</label>
              <input
                id="auth-name"
                className="auth-input"
                name="name"
                autoComplete="name"
                placeholder="Misalnya Sinta"
                maxLength={80}
                disabled={isBusy}
                required
              />
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="auth-input"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nama@email.com"
              disabled={isBusy}
              required
            />
          </div>

          <div className="auth-field">
            <div className="auth-field-header">
              <label htmlFor="auth-password">Kata sandi</label>
              {register && <span className="auth-field-hint">Minimal 8 karakter</span>}
            </div>
            <div className="password-wrap">
              <input
                id="auth-password"
                className="auth-input"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                placeholder={register ? "Buat kata sandi" : "Masukkan kata sandi"}
                minLength={register ? 8 : 6}
                disabled={isBusy}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={showPassword}
                disabled={isBusy}
              >
                <Icon name={showPassword ? "eyeOff" : "eye"} size={18} />
              </button>
            </div>
          </div>

          <Alert message={error} />
          {notice && (
            <p className="success-message" role="status">
              <Icon name="check" size={18} />
              <span>{notice}</span>
            </p>
          )}

          <button className="button button-primary auth-submit" disabled={isBusy} type="submit">
            {pending && <span className="auth-spinner" aria-hidden="true" />}
            <span>{pending ? "Memproses…" : register ? "Daftar akun" : "Masuk"}</span>
            {!pending && <Icon name="arrow" size={18} />}
          </button>
        </form>

        <div className="auth-footer">
          <span>{register ? "Sudah punya akun?" : "Belum punya akun?"}</span>
          <Link className="auth-switch-link" href={`${register ? "/login" : "/register"}${query}`}>
            <span>{register ? "Masuk di sini" : "Daftar sekarang"}</span>
            <Icon name="arrow" size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}

export function AuthScreen({ register = false }: { register?: boolean }) {
  return <Suspense fallback={<p className="subtle" role="status">Memuat formulir…</p>}><AuthFormInner register={register} /></Suspense>;
}
