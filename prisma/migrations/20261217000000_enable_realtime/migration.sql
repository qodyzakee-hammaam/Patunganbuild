-- Aktifkan Supabase Realtime (Postgres Changes) dan REPLICA IDENTITY FULL
-- pada tabel tagihan agar operasi INSERT, UPDATE, dan DELETE tersinkronisasi
-- secara realtime ke Host dan Peserta sesuai kebijakan RLS.

ALTER TABLE public.bills        REPLICA IDENTITY FULL;
ALTER TABLE public.bill_members REPLICA IDENTITY FULL;
ALTER TABLE public.items        REPLICA IDENTITY FULL;
ALTER TABLE public.item_eaters  REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY['bills', 'bill_members', 'items', 'item_eaters', 'notifications'] LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END
$$;
