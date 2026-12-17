"use client";

import { useEffect, useRef } from "react";
import { createBrowserSupabaseClient } from "./client";

type TokenCache = {
  accessToken: string;
  expiresAtMs: number;
};

let tokenCache: TokenCache | null = null;
let inflightToken: Promise<TokenCache | null> | null = null;

const authChannelName = "patungan:auth";
const authStorageKey = "patungan:auth-sync";

async function fetchRealtimeToken(forceRefresh = false): Promise<TokenCache | null> {
  const now = Date.now();
  if (!forceRefresh && tokenCache && tokenCache.expiresAtMs - now > 60_000) {
    return tokenCache;
  }

  if (!inflightToken) {
    inflightToken = fetch("/api/realtime/token", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          tokenCache = null;
          return null;
        }
        const payload = (await response.json()) as { accessToken?: string; expiresAt?: number | null };
        if (!payload.accessToken) {
          tokenCache = null;
          return null;
        }
        const expiresAtMs = payload.expiresAt ? payload.expiresAt * 1000 : Date.now() + 15 * 60_000;
        tokenCache = { accessToken: payload.accessToken, expiresAtMs };
        return tokenCache;
      })
      .catch(() => null)
      .finally(() => {
        inflightToken = null;
      });
  }

  return inflightToken;
}

export async function ensureRealtimeAuth(forceRefresh = false) {
  try {
    const supabase = createBrowserSupabaseClient();
    const token = await fetchRealtimeToken(forceRefresh);
    if (!token) return null;
    await supabase.realtime.setAuth(token.accessToken);
    return { supabase, expiresAtMs: token.expiresAtMs };
  } catch {
    return null;
  }
}

export function clearRealtimeAuth() {
  tokenCache = null;
  try {
    const supabase = createBrowserSupabaseClient();
    void supabase.realtime.setAuth(null);
  } catch {
    // Abaikan jika klien browser belum terinisialisasi.
  }
}

/** Memberi tahu tab lain di browser yang sama saat pengguna masuk atau keluar. */
export function notifyAuthChanged(event: "login" | "logout") {
  if (event === "logout") clearRealtimeAuth();
  try {
    const channel = new BroadcastChannel(authChannelName);
    channel.postMessage({ event, at: Date.now() });
    channel.close();
  } catch {
    // Fallback untuk browser tanpa BroadcastChannel.
  }
  try {
    window.localStorage.setItem(authStorageKey, `${event}:${Date.now()}`);
  } catch {
    // Abaikan jika penyimpanan browser dibatasi.
  }
}

export function useAuthTabSync(onAuthChange: (event: "login" | "logout") => void) {
  const callbackRef = useRef(onAuthChange);
  useEffect(() => {
    callbackRef.current = onAuthChange;
  }, [onAuthChange]);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(authChannelName);
      channel.onmessage = (message: MessageEvent<{ event?: "login" | "logout" }>) => {
        const type = message.data?.event;
        if (type === "login" || type === "logout") {
          tokenCache = null;
          callbackRef.current(type);
        }
      };
    } catch {
      channel = null;
    }

    function onStorage(event: StorageEvent) {
      if (event.key !== authStorageKey || !event.newValue) return;
      const type = event.newValue.startsWith("logout:") ? "logout" : "login";
      tokenCache = null;
      callbackRef.current(type);
    }

    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      channel?.close();
    };
  }, []);
}

export type RealtimeTableSubscription = {
  table: "bills" | "bill_members" | "items" | "item_eaters" | "notifications" | "profiles";
  event?: "*" | "INSERT" | "UPDATE" | "DELETE";
  filter?: string;
};

/**
 * Berlangganan Supabase Realtime (Postgres Changes + optional broadcast) dengan
 * autentikasi JWT otomatis, refresh token berkala, debounce, dan sinkronisasi saat
 * tab kembali aktif.
 */
export function useRealtimeSync(options: {
  channelName: string;
  tables: RealtimeTableSubscription[];
  broadcastChannel?: string;
  onChange: () => void;
  enabled?: boolean;
}) {
  const { channelName, tables, broadcastChannel, onChange, enabled = true } = options;
  const onChangeRef = useRef(onChange);
  const tablesKey = JSON.stringify(tables);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    let debounceTimer: number | undefined;
    let refreshTokenTimer: number | undefined;
    let retryTimer: number | undefined;
    let cleanupChannel: (() => void) | undefined;

    function triggerRefresh() {
      if (!active) return;
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = undefined;
        if (active) onChangeRef.current();
      }, 120);
    }

    async function connect(forceRefresh = false) {
      const auth = await ensureRealtimeAuth(forceRefresh);
      if (!active || !auth) return;

      const { supabase, expiresAtMs } = auth;
      const parsedTables = JSON.parse(tablesKey) as RealtimeTableSubscription[];

      const channel = supabase.channel(channelName);
      for (const item of parsedTables) {
        channel.on(
          "postgres_changes",
          {
            event: item.event ?? "*",
            schema: "public",
            table: item.table,
            ...(item.filter ? { filter: item.filter } : {}),
          },
          triggerRefresh,
        );
      }

      if (broadcastChannel) {
        channel.on("broadcast", { event: "bill_updated" }, triggerRefresh);
      }

      channel.subscribe((status: string) => {
        if (!active) return;
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          retryTimer = window.setTimeout(() => {
            if (!active) return;
            cleanupChannel?.();
            cleanupChannel = undefined;
            void connect(true);
          }, 2500);
        }
      });

      cleanupChannel = () => {
        void supabase.removeChannel(channel);
      };

      const msUntilRefresh = Math.max(30_000, expiresAtMs - Date.now() - 90_000);
      refreshTokenTimer = window.setTimeout(() => {
        void ensureRealtimeAuth(true);
      }, msUntilRefresh);
    }

    void connect(false);

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void ensureRealtimeAuth(false);
        triggerRefresh();
      }
    }

    function handleOnline() {
      void ensureRealtimeAuth(true);
      triggerRefresh();
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);

    return () => {
      active = false;
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      if (refreshTokenTimer !== undefined) window.clearTimeout(refreshTokenTimer);
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      cleanupChannel?.();
    };
  }, [channelName, tablesKey, broadcastChannel, enabled]);
}

/** Mengirim ping ringan ke channel tagihan setelah bergabung agar anggota lain juga langsung menyegarkan tampilan. */
export async function broadcastBillUpdated(billId: string) {
  const auth = await ensureRealtimeAuth(false);
  if (!auth) return;

  const { supabase } = auth;
  const channel = supabase.channel(`bill:${billId}`);
  try {
    await new Promise<void>((resolve) => {
      const timeout = window.setTimeout(resolve, 1500);
      channel.subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          void channel
            .send({ type: "broadcast", event: "bill_updated", payload: { billId } })
            .finally(() => {
              window.clearTimeout(timeout);
              resolve();
            });
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          window.clearTimeout(timeout);
          resolve();
        }
      });
    });
  } finally {
    await supabase.removeChannel(channel);
  }
}
