"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { billDate } from "../../domain/bill";
import { avatarThemes, getAvatarTheme, getInitials, type AvatarColor } from "../../domain/profile";
import { updateProfileAction } from "../../server/actions/profile";
import type { ProfileStatsDto, UserProfileDto } from "../../types/bill";
import { Icon } from "../ui/icon";
import { Alert, useServerAction } from "./ui-feedback";

export function ProfileScreen({
  profile,
  stats,
}: {
  profile: UserProfileDto;
  stats: ProfileStatsDto;
}) {
  const router = useRouter();
  const action = useServerAction();
  const [name, setName] = useState(profile.name);
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(profile.avatarColor);
  const [saved, setSaved] = useState(false);

  const theme = getAvatarTheme(avatarColor);
  const trimmedName = name.trim();
  const hasChanges = trimmedName !== profile.name || avatarColor !== profile.avatarColor;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const updated = await action.run(() =>
      updateProfileAction({
        name: trimmedName,
        avatarColor,
      }),
    );
    if (updated) {
      setName(updated.name);
      setAvatarColor(updated.avatarColor);
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <>
      <div className="page-heading page-heading-actions">
        <div>
          <h1>Profil saya</h1>
          <p>Atur nama tampilan dan warna avatar yang dilihat Host maupun Peserta di setiap tagihan.</p>
        </div>
        <Link className="button button-outline" href="/bills">
          <Icon name="back" size={16} /> Tagihan saya
        </Link>
      </div>

      <div className="profile-grid">
        <aside className="panel profile-preview-card" aria-label="Pratinjau profil">
          <div className="profile-hero">
            <span
              className="avatar avatar-xl"
              style={{ background: theme.bg, color: theme.fg }}
              aria-hidden="true"
            >
              {getInitials(trimmedName || profile.name)}
            </span>
            <div className="profile-hero-text">
              <span className="badge">{theme.label}</span>
              <h2>{trimmedName || "Nama tampilan"}</h2>
              <p className="subtle">{profile.email}</p>
              <small className="subtle">Bergabung {billDate(profile.createdAt)}</small>
            </div>
          </div>

          <dl className="profile-stats">
            <div>
              <dt>Total tagihan</dt>
              <dd>{stats.totalBills}</dd>
            </div>
            <div>
              <dt>Sebagai Host</dt>
              <dd>{stats.hostedBills}</dd>
            </div>
            <div>
              <dt>Sebagai Peserta</dt>
              <dd>{stats.joinedBills}</dd>
            </div>
          </dl>
        </aside>

        <section className="panel form-panel" aria-labelledby="edit-profile-title">
          <h2 id="edit-profile-title" className="profile-section-title">Ubah nama &amp; tampilan</h2>
          <form className="stack-form" onSubmit={submit}>
            <label htmlFor="profile-name">Nama tampilan</label>
            <input
              id="profile-name"
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setSaved(false);
              }}
              placeholder="Misalnya Raka atau Nadia"
              maxLength={80}
              disabled={action.pending}
              required
            />

            <label htmlFor="profile-email">Email akun</label>
            <input
              id="profile-email"
              value={profile.email}
              disabled
              readOnly
              aria-describedby="profile-email-hint"
            />
            <p className="subtle profile-hint" id="profile-email-hint">
              Email terhubung ke akun masuk kamu dan tidak ditampilkan ke peserta lain.
            </p>

            <fieldset className="color-picker-group">
              <legend>Warna tampilan profil</legend>
              <div className="color-swatch-grid">
                {avatarThemes.map((option) => {
                  const active = avatarColor === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={`color-swatch${active ? " color-swatch-active" : ""}`}
                      aria-pressed={active}
                      disabled={action.pending}
                      onClick={() => {
                        setAvatarColor(option.id);
                        setSaved(false);
                      }}
                    >
                      <span
                        className="color-swatch-dot"
                        style={{ background: option.bg, color: option.fg }}
                        aria-hidden="true"
                      >
                        {active ? <Icon name="check" size={14} /> : getInitials(trimmedName || profile.name)}
                      </span>
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <Alert message={action.error} />
            {saved && (
              <p className="profile-saved" role="status">
                <Icon name="check" size={17} /> Profil berhasil diperbarui.
              </p>
            )}

            <div className="profile-form-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={action.pending || !hasChanges || !trimmedName}
              >
                {action.pending ? "Menyimpan…" : "Simpan profil"} <Icon name="check" size={17} />
              </button>
              {hasChanges && (
                <button
                  type="button"
                  className="button button-outline"
                  disabled={action.pending}
                  onClick={() => {
                    setName(profile.name);
                    setAvatarColor(profile.avatarColor);
                    setSaved(false);
                    action.clearError();
                  }}
                >
                  Batalkan
                </button>
              )}
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
