-- Mendukung pilihan mode pajak & layanan: keseluruhan tagihan (BILL)
-- atau per makanan/minuman (PER_ITEM).

CREATE TYPE "ChargeMode" AS ENUM ('BILL', 'PER_ITEM');

ALTER TABLE public.bills
  ADD COLUMN "charge_mode" "ChargeMode" NOT NULL DEFAULT 'BILL';

ALTER TABLE public.items
  ADD COLUMN "tax_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN "service_percent" DECIMAL(5,2) NOT NULL DEFAULT 0;

ALTER TABLE public.items
  ADD CONSTRAINT items_tax_percent_range CHECK (tax_percent BETWEEN 0 AND 100),
  ADD CONSTRAINT items_service_percent_range CHECK (service_percent BETWEEN 0 AND 100);
