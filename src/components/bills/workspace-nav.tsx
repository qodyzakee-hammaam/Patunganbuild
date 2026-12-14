"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { logoutAction } from "../../server/actions/auth";
import type { NotificationDto } from "../../types/bill";
import { NotificationCenter } from "./notification-center";
import { Alert, useServerAction } from "./ui-feedback";

export function WorkspaceNavClient({
  userId,
  profileName,
  notifications = [],
}: {
  userId?: string | null;
  profileName: string | null;
  notifications?: NotificationDto[];
}) {
  const router = useRouter();
  const action = useServerAction();

  async function handleLogout() {
    const result = await action.run(() => logoutAction());
    if (result) {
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
          <span className="avatar" title={profileName} aria-hidden="true">
            {profileName.slice(0, 1).toUpperCase()}
          </span>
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
