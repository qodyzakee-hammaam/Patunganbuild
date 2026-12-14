"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { logoutAction } from "../../server/actions/auth";
import { Alert, useServerAction } from "./ui-feedback";

export function WorkspaceNavClient({ profileName }: { profileName: string | null }) {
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
      {profileName ? (
        <div className="nav-profile">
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
