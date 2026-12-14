"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createBrowserSupabaseClient } from "../../lib/supabase/client";
import { markNotificationsReadAction } from "../../server/actions/notifications";
import type { NotificationDto } from "../../types/bill";
import { Icon } from "../ui/icon";

const notificationDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

function notificationPath(entry: NotificationDto) {
  const bill = `/bills/${encodeURIComponent(entry.billId)}`;
  return entry.destination === "settle" ? `${bill}/settle` : bill;
}

export function NotificationCenter({
  userId,
  entries,
}: {
  userId: string;
  entries: NotificationDto[];
}) {
  const router = useRouter();
  const panelId = useId();
  const panel = useRef<HTMLElement>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [optimisticReadIds, setOptimisticReadIds] = useState<string[]>([]);

  const readSet = new Set(optimisticReadIds);
  const viewEntries = entries.map((entry) => ({
    ...entry,
    read: entry.read || readSet.has(entry.id),
  }));

  const newest = viewEntries[0];
  const [initialId] = useState(newest?.id);
  const [dismissed, setDismissed] = useState<string>();
  const toast = newest && !newest.read && newest.id !== initialId && newest.id !== dismissed ? newest : null;
  const toastId = toast?.id;

  useEffect(() => {
    if (!toastId) return;
    const timer = window.setTimeout(() => setDismissed(toastId), 6500);
    return () => window.clearTimeout(timer);
  }, [toastId]);

  // Langganan Supabase Realtime agar notifikasi dari anggota lain langsung muncul tanpa muat ulang manual.
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    try {
      const supabase = createBrowserSupabaseClient();
      const channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `recipient_id=eq.${userId}`,
          },
          () => {
            router.refresh();
          },
        )
        .subscribe();

      cleanup = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      // Realtime opsional jika variabel browser belum dikonfigurasi.
    }
    return () => cleanup?.();
  }, [userId, router]);

  const unreadIds = viewEntries.filter((entry) => !entry.read).map((entry) => entry.id);

  async function markRead(ids: string[]) {
    if (!ids.length || pending) return;
    setError("");
    setPending(true);
    setOptimisticReadIds((prev) => [...new Set([...prev, ...ids])]);

    try {
      const result = await markNotificationsReadAction({ ids });
      if (!result.ok) {
        setOptimisticReadIds((prev) => prev.filter((id) => !ids.includes(id)));
        setError(result.message);
        return;
      }
      router.refresh();
    } catch {
      setOptimisticReadIds((prev) => prev.filter((id) => !ids.includes(id)));
      setError("Gagal memperbarui status notifikasi. Coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="notification-center">
      <button
        type="button"
        className="icon-button notification-toggle"
        popoverTarget={panelId}
        aria-label={unreadIds.length ? `Notifikasi, ${unreadIds.length} belum dibaca` : "Notifikasi"}
      >
        <Icon name="bell" size={22} />
        {unreadIds.length > 0 && (
          <span className="notification-count" aria-hidden="true">
            {unreadIds.length > 99 ? "99+" : unreadIds.length}
          </span>
        )}
      </button>

      <section
        ref={panel}
        id={panelId}
        className="panel notification-panel"
        popover="auto"
        aria-labelledby={`${panelId}-title`}
      >
        <div className="notification-heading">
          <h2 id={`${panelId}-title`}>Notifikasi</h2>
          <button
            type="button"
            className="text-link"
            aria-disabled={!unreadIds.length || pending}
            onClick={() => void markRead(unreadIds)}
          >
            Tandai semua dibaca
          </button>
        </div>
        {error && <p className="error-message" role="alert">{error}</p>}
        {viewEntries.length ? (
          <ul className="notification-list" role="list">
            {viewEntries.map((entry) => (
              <li key={entry.id}>
                <Link
                  className="notification-entry"
                  data-unread={!entry.read || undefined}
                  href={notificationPath(entry)}
                  onClick={() => {
                    if (!entry.read) void markRead([entry.id]);
                    panel.current?.hidePopover();
                  }}
                >
                  <strong>{entry.billTitle}</strong>
                  <span>{entry.message}</span>
                  <time dateTime={entry.createdAt}>{notificationDate.format(new Date(entry.createdAt))}</time>
                  {!entry.read && <span className="sr-only">Belum dibaca</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="notification-empty subtle">Belum ada notifikasi.</p>
        )}
      </section>

      <div className={toast ? "notification-toast panel" : "sr-only"}>
        <div role="status" aria-atomic="true" className="notification-toast-content">
          {toast && (
            <>
              <strong>{toast.billTitle}</strong>
              <span>{toast.message}</span>
            </>
          )}
        </div>
        {toastId && (
          <button
            type="button"
            className="icon-button"
            aria-label="Tutup pemberitahuan"
            onClick={() => setDismissed(toastId)}
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
