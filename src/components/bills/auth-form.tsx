"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, type FormEvent } from "react";
import { inviteQuery, normalizeInviteCode } from "../../lib/auth/navigation";
import { loginWithEmailAction, registerWithEmailAction } from "../../server/actions/auth";
import { Icon } from "../ui/icon";
import { Alert } from "./ui-feedback";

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
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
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
    <div className="form-stage">
      <div className="form-intro">
        <Link className="text-link" href="/"><Icon name="back" size={17} /> Beranda</Link>
        <h1>{register ? "Daftar ke Patungan." : "Masuk ke Patungan."}</h1>
        <p>
          {invite
            ? "Masuk untuk melihat tagihan yang dibagikan lewat undanganmu."
            : "Lanjutkan dengan Google atau akun email untuk mengelola dan berbagi tagihan."}
        </p>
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
        <div className="auth-divider"><span>atau dengan email</span></div>
        <form className="stack-form" onSubmit={submit}>
          {register && (
            <>
              <label htmlFor="auth-name">Nama lengkap</label>
              <input id="auth-name" name="name" autoComplete="name" placeholder="Misalnya Sinta" maxLength={80} required />
            </>
          )}
          <label htmlFor="auth-email">Email</label>
          <input id="auth-email" name="email" type="email" autoComplete="email" placeholder="nama@email.com" required />
          <label htmlFor="auth-password">Kata sandi</label>
          <input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            placeholder={register ? "Minimal 8 karakter" : "Masukkan kata sandi"}
            minLength={register ? 8 : 6}
            required
          />
          <Alert message={error} />
          {notice && <p className="subtle" role="status">{notice}</p>}
          <button className="button button-primary" disabled={pending} type="submit">
            {pending ? "Memproses…" : register ? "Daftar akun" : "Masuk"} <Icon name="arrow" />
          </button>
        </form>
        <p className="subtle">
          {register ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
          <Link className="inline-link" href={`${register ? "/login" : "/register"}${query}`}>
            {register ? "Masuk" : "Daftar"}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function AuthScreen({ register = false }: { register?: boolean }) {
  return <Suspense fallback={<p role="status">Memuat formulir…</p>}><AuthFormInner register={register} /></Suspense>;
}
