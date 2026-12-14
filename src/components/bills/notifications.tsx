"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { demoMessage, markNotificationsRead, type BillNotification, type notificationsFor } from "../../lib/demo/store";
import { Icon } from "../ui/icon";

const notificationDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

function notificationPath(notification: BillNotification) {
  const bill = `/bills/${encodeURIComponent(notification.billId)}`;
  return notification.destination === "settle" ? `${bill}/settle` : bill;
}

export function NotificationCenter({ entries }: { entries: ReturnType<typeof notificationsFor> }) {
  const panelId = useId();
  const panel = useRef<HTMLElement>(null);
  const [error, setError] = useState("");
  const newest = entries[0];
  const [initialId] = useState(newest?.notification.id);
  const [dismissed, setDismissed] = useState<string>();
  const toast = newest && !newest.read && newest.notification.id !== initialId && newest.notification.id !== dismissed ? newest : null;
  const toastId = toast?.notification.id;

  useEffect(() => {
    if (!toastId) return;
    const timer = window.setTimeout(() => setDismissed(toastId), 6500);
    return () => window.clearTimeout(timer);
  }, [toastId]);

  const unreadIds = entries.filter((entry) => !entry.read).map((entry) => entry.notification.id);

  function markRead(ids: string[]) {
    if (!ids.length) return;
    setError("");
    markNotificationsRead(ids).catch((failure) => setError(demoMessage(failure)));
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
        {unreadIds.length > 0 && <span className="notification-count" aria-hidden="true">{unreadIds.length > 99 ? "99+" : unreadIds.length}</span>}
      </button>

      <section ref={panel} id={panelId} className="panel notification-panel" popover="auto" aria-labelledby={`${panelId}-title`}>
        <div className="notification-heading">
          <h2 id={`${panelId}-title`}>Notifikasi</h2>
          <button type="button" className="text-link" aria-disabled={!unreadIds.length} onClick={() => markRead(unreadIds)}>Tandai semua dibaca</button>
        </div>
        {error && <p className="error-message" role="alert">{error}</p>}
        {entries.length ? (
          <ul className="notification-list" role="list">
            {entries.map(({ notification, billTitle, read }) => (
              <li key={notification.id}>
                <Link
                  className="notification-entry"
                  data-unread={!read || undefined}
                  href={notificationPath(notification)}
                  onClick={() => {
                    if (!read) markRead([notification.id]);
                    panel.current?.hidePopover();
                  }}
                >
                  <strong>{billTitle}</strong>
                  <span>{notification.message}</span>
                  <time dateTime={notification.createdAt}>{notificationDate.format(new Date(notification.createdAt))}</time>
                  {!read && <span className="sr-only">Belum dibaca</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="notification-empty subtle">Belum ada notifikasi.</p>}
      </section>

      <div className={toast ? "notification-toast panel" : "sr-only"}>
        <div role="status" aria-atomic="true" className="notification-toast-content">
          {toast && <><strong>{toast.billTitle}</strong><span>{toast.notification.message}</span></>}
        </div>
        {toastId && <button type="button" className="icon-button" aria-label="Tutup pemberitahuan" onClick={() => setDismissed(toastId)}><Icon name="close" size={18} /></button>}
      </div>
    </div>
  );
}
