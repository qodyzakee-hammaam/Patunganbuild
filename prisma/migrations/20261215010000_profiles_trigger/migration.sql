-- Profil aplikasi untuk setiap pengguna Supabase Auth.
-- profiles.id mengikuti auth.users.id dan ikut terhapus saat akun dihapus.

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_id_fkey
  FOREIGN KEY (id) REFERENCES auth.users (id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email)
  VALUES (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Pengguna'
    ), 80),
    -- Akun tanpa email (mis. telepon) tetap mendapat profil dengan alamat unik yang tidak dapat dikirimi.
    coalesce(new.email, new.id::text || '@no-email.invalid')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Isi profil untuk pengguna yang sudah terdaftar sebelum migrasi ini.
INSERT INTO public.profiles (id, name, email)
SELECT
  u.id,
  left(coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Pengguna'
  ), 80),
  coalesce(u.email, u.id::text || '@no-email.invalid')
FROM auth.users u
ON CONFLICT DO NOTHING;
