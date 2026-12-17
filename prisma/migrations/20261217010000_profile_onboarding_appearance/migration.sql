-- Tambah tampilan profil (`avatar_color`) dan penanda onboarding nama (`onboarded_at`).
-- Juga aktifkan Realtime untuk `profiles` agar perubahan nama/warna langsung terlihat di tagihan bersama.

ALTER TABLE public.profiles
  ADD COLUMN "avatar_color" TEXT NOT NULL DEFAULT 'terracotta',
  ADD COLUMN "onboarded_at" TIMESTAMP(3);

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_avatar_color_valid
  CHECK (avatar_color IN ('terracotta', 'forest', 'ochre', 'indigo', 'plum', 'espresso'));

ALTER TABLE public.profiles REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'profiles'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
    END IF;
  END IF;
END
$$;
