"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { defaultAvatarColor, getAvatarTheme, getInitials, type AvatarColor } from "../../domain/profile";
import { notifyAuthChanged, useAuthTabSync } from "../../lib/supabase/realtime";
import { logoutAction } from "../../server/actions/auth";
import type { NotificationDto } from "../../types/bill";
import { NotificationCenter } from "./notification-center";
import { Alert, useServerAction } from "./ui-feedback";

export function WorkspaceNavClient({
  userId,
  profileName,
  avatarColor = defaultAvatarColor,
  notifications = [],
}: {
  userId?: string | null;
  profileName: string | null;
  avatarColor?: AvatarColor;
  notifications?: NotificationDto[];
}) {
  const router = useRouter();
  const action = useServerAction();
  const theme = getAvatarTheme(avatarColor);

  useEffect(() => {
    if (!userId) return;
    try {
      const key = "patungan:active-uid";
      if (window.sessionStorage.getItem(key) !== userId) {
        window.sessionStorage.setItem(key, userId);
        notifyAuthChanged("login");
      }
    } catch {
      // Abaikan jika sessionStorage dibatasi.
    }
  }, [userId]);

  useAuthTabSync((event) => {
    if (event === "logout") {
      try { window.sessionStorage.removeItem("patungan:active-uid"); } catch { /* ignore */ }
      router.replace("/login");
    }
    router.refresh();
  });

  async function handleLogout() {
    const result = await action.run(() => logoutAction());
    if (result) {
      try { window.sessionStorage.removeItem("patungan:active-uid"); } catch { /* ignore */ }
      notifyAuthChanged("logout");
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="workspace-nav-right">
      <nav aria-label="Navigasi tagihan">
        <Link className="text-link" href="/bills">Tagihan</Link>
        <Link className="text-link" href="/join">Gabung</Link>
      </nav>
      {profileName && userId ? (
        <div className="nav-profile">
          <NotificationCenter key={userId} userId={userId} entries={notifications} />
          <Link className="nav-profile-link" href="/profile" title={`Profil ${profileName}`}>
            <span
              className="avatar"
              style={{ background: theme.bg, color: theme.fg }}
              aria-hidden="true"
            >
              {getInitials(profileName)}
            </span>
            <span className="nav-profile-name">{profileName}</span>
          </Link>
          <button className="text-link" disabled={action.pending} onClick={handleLogout}>
            {action.pending ? "Keluar…" : "Keluar"}
          </button>
        </div>
      ) : (
        <Link className="button button-outline" href="/login">Masuk</Link>
      )}
      <Alert message={action.error} />
    </div>
  );
}
