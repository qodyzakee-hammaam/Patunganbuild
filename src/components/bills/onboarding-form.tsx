"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getAvatarTheme, getInitials, type AvatarColor } from "../../domain/profile";
import { notifyAuthChanged } from "../../lib/supabase/realtime";
import { completeOnboardingAction } from "../../server/actions/profile";
import { Icon } from "../ui/icon";
import { Alert, useServerAction } from "./ui-feedback";

export function OnboardingForm({
  initialName,
  email,
  avatarColor,
  inviteCode,
}: {
  initialName: string;
  email: string;
  avatarColor: AvatarColor;
  inviteCode: string;
}) {
  const router = useRouter();
  const action = useServerAction();
  const [name, setName] = useState("");
  const theme = getAvatarTheme(avatarColor);
  const previewName = name.trim();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await action.run(() =>
      completeOnboardingAction({
        name,
        inviteCode: inviteCode || undefined,
      }),
    );
    if (result) {
      notifyAuthChanged("login");
      router.replace(result.redirectTo);
      router.refresh();
    }
  }

  return (
    <div className="auth-stage">
      <div className="auth-intro">
        {inviteCode && (
          <span className="auth-invite-pill">
            <Icon name="link" size={15} /> Undangan: {inviteCode}
          </span>
        )}
        <h1>
          Kenalan dulu di <em>Patungan.</em>
        </h1>
        <p>
          {inviteCode
            ? "Masukkan nama panggilanmu agar Host dan teman-teman di tagihan ini mudah mengenalimu."
            : "Masukkan nama yang ingin ditampilkan di tagihan. Kamu bisa mengubahnya kapan saja di halaman profil."}
        </p>
      </div>

      <section className="auth-card" aria-label="Lengkapi nama tampilan">
        <div className="profile-mini-preview">
          <span
            className="avatar avatar-lg"
            style={{ background: theme.bg, color: theme.fg }}
            aria-hidden="true"
          >
            {getInitials(previewName || initialName)}
          </span>
          <div className="profile-mini-meta">
            <strong>{previewName || "Nama kamu"}</strong>
            <small>{email}</small>
          </div>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <div className="auth-field">
            <div className="auth-field-header">
              <label htmlFor="onboarding-name">Nama tampilan</label>
              <span className="auth-field-hint">Maks. 80 karakter</span>
            </div>
            <input
              id="onboarding-name"
              className="auth-input"
              name="name"
              autoComplete="name"
              autoFocus
              placeholder={initialName ? `Misalnya ${initialName}` : "Misalnya Raka atau Nadia"}
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={action.pending}
              required
            />
          </div>

          <Alert message={action.error} />

          <button type="submit" className="button button-primary auth-submit" disabled={action.pending}>
            {action.pending && <span className="auth-spinner" aria-hidden="true" />}
            <span>
              {action.pending
                ? "Menyimpan…"
                : inviteCode
                  ? "Lanjut ke undangan"
                  : "Mulai pakai Patungan"}
            </span>
            {!action.pending && <Icon name="arrow" size={18} />}
          </button>
        </form>
      </section>
    </div>
  );
}
