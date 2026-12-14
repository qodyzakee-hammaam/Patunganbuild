-- Row Level Security sebagai lapisan pertahanan kedua (PRD bagian 3 dan 6.6).
-- Prisma terhubung sebagai role pemilik tabel sehingga tidak dibatasi RLS;
-- otorisasi utama tetap di src/server/policies.
--
-- Klien Supabase (anon/authenticated) hanya diberi akses BACA sesuai keanggotaan.
-- Semua perubahan data wajib melalui Server Actions, sehingga tidak ada kebijakan
-- INSERT/UPDATE/DELETE untuk klien: Peserta tidak dapat menulis status LUNAS,
-- mengubah menu, atau memilih item untuk orang lain lewat API Supabase.

ALTER TABLE public.profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_eaters  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;

-- Cabut hak tulis bawaan Supabase dari role klien; anon tidak membaca apa pun.
REVOKE ALL ON public.profiles, public.bills, public.bill_members, public.items,
  public.item_eaters, public._prisma_migrations FROM anon, authenticated;
GRANT SELECT ON public.profiles, public.bills, public.bill_members, public.items,
  public.item_eaters TO authenticated;

-- Fungsi bantu. SECURITY DEFINER agar tidak memicu rekursi kebijakan pada bill_members.
CREATE OR REPLACE FUNCTION public.is_bill_member(b uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.bill_members
    WHERE bill_id = b AND user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_bill_host(b uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.bill_members
    WHERE bill_id = b AND user_id = (SELECT auth.uid()) AND role = 'HOST'
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_bill_with(p uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.bill_members mine
    JOIN public.bill_members theirs ON theirs.bill_id = mine.bill_id
    WHERE mine.user_id = (SELECT auth.uid()) AND theirs.user_id = p
  );
$$;

REVOKE ALL ON FUNCTION public.is_bill_member(uuid), public.is_bill_host(uuid),
  public.shares_bill_with(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_bill_member(uuid), public.is_bill_host(uuid),
  public.shares_bill_with(uuid) TO authenticated;

-- Profil: diri sendiri dan orang yang berada di tagihan yang sama.
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR public.shares_bill_with(id));

-- Tagihan dan menu: hanya anggota yang membaca.
CREATE POLICY bills_select ON public.bills
  FOR SELECT TO authenticated
  USING (public.is_bill_member(id));

CREATE POLICY items_select ON public.items
  FOR SELECT TO authenticated
  USING (public.is_bill_member(bill_id));

-- Pilihan pesanan: anggota tagihan membaca semua pilihan pada tagihan itu.
CREATE POLICY item_eaters_select ON public.item_eaters
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.items i
    WHERE i.id = item_id AND public.is_bill_member(i.bill_id)
  ));

-- Anggota: setiap orang melihat barisnya sendiri, Host melihat semua.
CREATE POLICY bill_members_select ON public.bill_members
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_bill_host(bill_id));
