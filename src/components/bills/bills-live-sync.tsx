"use client";

import { useRouter } from "next/navigation";
import { useRealtimeSync } from "../../lib/supabase/realtime";

/** Menyinkronkan daftar tagihan `/bills` secara realtime saat ada perubahan anggota, item, atau status. */
export function BillsLiveSync({ userId }: { userId: string }) {
  const router = useRouter();

  useRealtimeSync({
    channelName: `bills-list:${userId}`,
    tables: [
      { table: "bills", event: "*" },
      { table: "bill_members", event: "*" },
      { table: "items", event: "*" },
      { table: "item_eaters", event: "*" },
    ],
    onChange: () => router.refresh(),
  });

  return null;
}
