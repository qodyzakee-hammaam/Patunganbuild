"use client";

import { useRef, useState, type ReactNode } from "react";
import type { ActionResult } from "../../types/bill";
import { Icon } from "../ui/icon";

export function Alert({ message }: { message: string }) {
  return message ? <p className="error-message" role="alert">{message}</p> : null;
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty-state panel">
      <span className="icon-tile"><Icon name="receipt" size={25} /></span>
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export function useServerAction() {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run<T>(action: () => Promise<ActionResult<T>>): Promise<T | null> {
    if (busy.current) return null;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.message);
        return null;
      }
      return result.data;
    } catch {
      setError("Koneksi gagal. Periksa jaringan lalu coba lagi.");
      return null;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { run, pending, error, clearError: () => setError("") };
}
