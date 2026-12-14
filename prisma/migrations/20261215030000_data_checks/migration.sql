-- Batasan data di tingkat basis data. Prisma tidak memodelkan CHECK constraint,
-- sehingga ditulis sebagai SQL kustom. Nilai mengikuti src/domain/bill.ts (limits).

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_name_length CHECK (char_length(name) BETWEEN 1 AND 80);

ALTER TABLE public.bills
  ADD CONSTRAINT bills_title_length CHECK (char_length(title) BETWEEN 1 AND 72),
  ADD CONSTRAINT bills_tax_percent_range CHECK (tax_percent BETWEEN 0 AND 100),
  ADD CONSTRAINT bills_service_percent_range CHECK (service_percent BETWEEN 0 AND 100),
  ADD CONSTRAINT bills_invite_code_format CHECK (invite_code ~ '^[A-Z0-9]{6,12}$');

ALTER TABLE public.items
  ADD CONSTRAINT items_name_length CHECK (char_length(name) BETWEEN 1 AND 64),
  ADD CONSTRAINT items_price_range CHECK (price BETWEEN 1 AND 99999999),
  ADD CONSTRAINT items_qty_range CHECK (qty BETWEEN 1 AND 99);
