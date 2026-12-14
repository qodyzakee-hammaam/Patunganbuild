# PRD Teknis: Struktur Aplikasi Tunggal, Prisma, dan Supabase

| | |
|---|---|
| **Produk** | Patungan (Split Bill Multi-Role) |
| **Dokumen** | PRD teknis pelengkap `PRD.md` |
| **Versi** | 0.1 (draf) |
| **Tanggal** | 14 Desember 2026 |
| **Cakupan** | Struktur folder, lapisan kode, skema basis data, migrasi, dan aturan akses |

## 1. Ringkasan

Dokumen ini menetapkan cara kode dan basis data Patungan disusun. Keputusan utamanya:

1. **Single Application Structure:** satu repositori, satu aplikasi Next.js, satu unit deploy. Tidak ada monorepo (`apps/` dan `packages/`), tidak ada layanan terpisah.
2. **Prisma** sebagai sumber kebenaran skema tabel dan riwayat migrasi.
3. **Supabase** sebagai penyedia PostgreSQL, autentikasi, dan realtime.
4. **Otorisasi berlapis:** pemeriksaan role di lapisan layanan aplikasi (utama) dan Row Level Security di basis data (pertahanan tambahan).

## 2. Tujuan dan non-tujuan

### Tujuan
- Struktur folder yang mudah dipahami pewawancara dalam 1 menit pertama membuka repo.
- Pemisahan tegas antara tampilan, aksi server, logika bisnis, dan akses data.
- Migrasi basis data yang berurutan, dapat diulang, dan dapat dijalankan di CI.
- Logika hitung (pajak, pembagian, pelunasan) murni dan mudah diuji tanpa basis data.
- Pengaturan lokal yang dapat dijalankan dengan beberapa perintah.

### Non-tujuan
- Memecah menjadi microservice atau monorepo.
- Backend terpisah (Express/NestJS). Logika server tinggal di aplikasi Next.js.
- Memakai Prisma Migrate dan Supabase CLI migrations **sekaligus** sebagai dua sumber migrasi (lihat keputusan di bagian 6).

## 3. Keputusan arsitektur

| # | Keputusan | Alasan |
|---|---|---|
| D1 | Next.js (App Router) + TypeScript dalam satu aplikasi | Satu deploy, Server Actions menggantikan banyak endpoint, cocok untuk skala proyek ini |
| D2 | Prisma sebagai satu-satunya sumber migrasi skema | Tipe TypeScript otomatis dan riwayat migrasi tunggal |
| D3 | SQL kustom (trigger, fungsi, RLS) ditulis sebagai migrasi Prisma dengan `--create-only` | Prisma tidak memodelkan RLS; dengan cara ini semuanya tetap dalam satu riwayat |
| D4 | Supabase Auth untuk identitas; tabel `profiles` memetakan `auth.users` | Menghindari penulisan sistem login sendiri |
| D5 | Role disimpan di `bill_members`, bukan di profil | Satu orang bisa menjadi Host di satu tagihan dan Peserta di lainnya |
| D6 | Uang disimpan sebagai `Int` (rupiah utuh) | Menghindari galat pembulatan desimal |
| D7 | Logika bisnis di `src/domain` tanpa impor Prisma, React, atau Supabase | Mudah diuji dan dipakai ulang |

### Catatan penting: Prisma dan RLS

Prisma terhubung ke Supabase sebagai role `postgres`, yang **melewati** RLS. Artinya:

- Kueri lewat **Prisma** tidak dibatasi RLS. Pembatasan role harus ditegakkan di `src/server/policies` dan dipanggil oleh setiap layanan.
- Kueri lewat **supabase-js** (misalnya langganan Realtime dari browser) **dibatasi** RLS memakai identitas pengguna.
- Karena itu RLS tetap ditulis sebagai lapisan kedua: jika ada bug di kode aplikasi atau ada akses langsung lewat klien Supabase, data tetap terlindungi.

## 4. Struktur folder

```
patungan/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   ├── 20261215000000_init/
│   │   │   └── migration.sql
│   │   ├── 20261215010000_profiles_trigger/
│   │   │   └── migration.sql
│   │   └── 20261215020000_enable_rls/
│   │       └── migration.sql
│   └── seed.ts
├── supabase/
│   └── config.toml                 # konfigurasi Supabase lokal (supabase start)
├── src/
│   ├── app/                        # LAPIS TAMPILAN dan routing
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx          # memerlukan sesi login
│   │   │   ├── bills/
│   │   │   │   ├── page.tsx        # daftar tagihan
│   │   │   │   ├── new/page.tsx    # Host: buat tagihan
│   │   │   │   └── [billId]/
│   │   │   │       ├── page.tsx    # tampilan menyesuaikan role
│   │   │   │       └── settle/page.tsx
│   │   │   └── join/[code]/page.tsx
│   │   ├── auth/callback/route.ts  # penukaran kode OAuth Supabase
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                     # tombol, input, kartu (generik)
│   │   └── bills/                  # ItemRow, EaterChips, SettlementList, dll.
│   ├── server/                     # LAPIS SERVER (hanya jalan di server)
│   │   ├── actions/                # Server Actions, satu berkas per fitur
│   │   │   ├── bills.ts
│   │   │   ├── items.ts
│   │   │   ├── members.ts
│   │   │   └── payments.ts
│   │   ├── services/               # alur kerja + akses Prisma
│   │   │   ├── bill.service.ts
│   │   │   ├── item.service.ts
│   │   │   ├── member.service.ts
│   │   │   └── payment.service.ts
│   │   └── policies/
│   │       └── bill.policy.ts      # requireMember, requireHost, requireSelfOrHost
│   ├── domain/                     # LOGIKA MURNI (tanpa I/O)
│   │   ├── money.ts                # format rupiah, pembulatan
│   │   ├── split.ts                # bagi item, pajak proporsional
│   │   ├── settle.ts               # transfer minimum (greedy)
│   │   └── __tests__/
│   ├── lib/
│   │   ├── prisma.ts               # singleton PrismaClient
│   │   ├── env.ts                  # validasi variabel lingkungan
│   │   └── supabase/
│   │       ├── client.ts           # klien browser
│   │       ├── server.ts           # klien server (cookie)
│   │       └── middleware.ts       # penyegaran sesi
│   ├── validations/                # skema Zod untuk input
│   │   ├── bill.ts
│   │   └── item.ts
│   ├── types/
│   └── middleware.ts               # melindungi rute (app)
├── tests/
│   └── e2e/                        # Playwright: alur Host dan Peserta
├── .env.example
├── .github/workflows/ci.yml
├── package.json
├── tsconfig.json
├── next.config.ts
└── README.md
```

### Aturan ketergantungan antar lapisan

```
app (halaman, komponen)
  └─> server/actions
        └─> server/policies   (cek role)
        └─> server/services
              └─> lib/prisma
              └─> domain      (logika murni)
```

| Lapisan | Boleh mengimpor | Dilarang mengimpor |
|---|---|---|
| `domain` | tidak ada (hanya TypeScript murni) | Prisma, React, Supabase, `server` |
| `server/services` | `domain`, `lib/prisma` | `app`, `components` |
| `server/actions` | `services`, `policies`, `validations` | langsung `lib/prisma` |
| `app`, `components` | `server/actions` (lewat form/aksi), `components`, `types` | `lib/prisma`, `services` |

Aturan ini dijaga dengan ESLint (`no-restricted-imports`) agar tidak bergantung pada kedisiplinan manual.

## 5. Skema basis data (Prisma)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  // URL koneksi: lihat bagian 6 (tergantung versi Prisma)
}

enum BillRole {
  HOST
  PESERTA
}

enum PaymentStatus {
  BELUM
  MENUNGGU
  LUNAS
}

model Profile {
  id        String   @id @db.Uuid          // sama dengan auth.users.id
  name      String
  email     String   @unique
  createdAt DateTime @default(now()) @map("created_at")

  hostedBills Bill[]       @relation("BillHost")
  memberships BillMember[]
  eats        ItemEater[]

  @@map("profiles")
}

model Bill {
  id             String   @id @default(uuid()) @db.Uuid
  title          String
  billDate       DateTime @map("bill_date") @db.Date
  taxPercent     Decimal  @default(0) @map("tax_percent") @db.Decimal(5, 2)
  servicePercent Decimal  @default(0) @map("service_percent") @db.Decimal(5, 2)
  hostId         String   @map("host_id") @db.Uuid
  inviteCode     String   @unique @map("invite_code")
  locked         Boolean  @default(false)
  createdAt      DateTime @default(now()) @map("created_at")

  host    Profile      @relation("BillHost", fields: [hostId], references: [id])
  members BillMember[]
  items   Item[]

  @@index([hostId])
  @@map("bills")
}

model BillMember {
  billId String        @map("bill_id") @db.Uuid
  userId String        @map("user_id") @db.Uuid
  role   BillRole      @default(PESERTA)
  status PaymentStatus @default(BELUM)
  joinedAt DateTime    @default(now()) @map("joined_at")

  bill Bill    @relation(fields: [billId], references: [id], onDelete: Cascade)
  user Profile @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([billId, userId])
  @@index([userId])
  @@map("bill_members")
}

model Item {
  id     String @id @default(uuid()) @db.Uuid
  billId String @map("bill_id") @db.Uuid
  name   String
  price  Int                      // rupiah per satuan
  qty    Int    @default(1)

  bill   Bill        @relation(fields: [billId], references: [id], onDelete: Cascade)
  eaters ItemEater[]

  @@index([billId])
  @@map("items")
}

model ItemEater {
  itemId String @map("item_id") @db.Uuid
  userId String @map("user_id") @db.Uuid

  item Item    @relation(fields: [itemId], references: [id], onDelete: Cascade)
  user Profile @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([itemId, userId])
  @@index([userId])
  @@map("item_eaters")
}
```

**Aturan skema**
- Penamaan: model `PascalCase`, tabel dan kolom `snake_case` lewat `@map` dan `@@map`.
- Semua kunci utama bertipe `uuid`. `profiles.id` mengikuti `auth.users.id`.
- Setiap kunci asing punya indeks.
- `onDelete: Cascade` pada data turunan tagihan agar penghapusan tagihan tidak meninggalkan data yatim.
- Satu Host per tagihan: dijamin oleh `bills.host_id` dan diselaraskan dengan baris `bill_members` ber-role `HOST` saat tagihan dibuat (dalam satu transaksi).

## 6. Strategi migrasi

### 6.1 Prinsip
- **Prisma Migrate adalah satu-satunya jalur** perubahan skema. Folder `prisma/migrations` adalah riwayat resmi.
- Perubahan yang tidak bisa diungkapkan di `schema.prisma` (trigger, fungsi, RLS, FK ke skema `auth`) tetap ditulis sebagai migrasi Prisma menggunakan `--create-only`, lalu SQL-nya diedit manual.
- Supabase CLI dipakai untuk **menjalankan Supabase lokal** (`supabase start`) dan pengaturan proyek, bukan untuk membuat migrasi skema aplikasi.

### 6.2 Variabel lingkungan

```bash
# .env.example
# Koneksi aplikasi (lewat pooler Supabase, port 6543)
DATABASE_URL="postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true"

# Koneksi langsung untuk migrasi (port 5432)
DIRECT_URL="postgresql://postgres:PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres"

NEXT_PUBLIC_SUPABASE_URL="https://PROJECT_REF.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="..."
SUPABASE_SERVICE_ROLE_KEY="..."   # hanya di server, jangan pernah diekspos ke klien
```

- `DATABASE_URL` melewati pooler untuk kueri aplikasi (cocok untuk lingkungan serverless).
- `DIRECT_URL` dipakai oleh perintah migrasi, karena migrasi memerlukan koneksi langsung.
- Pada Prisma versi lama, keduanya dibaca dari `datasource` (`url` dan `directUrl`). Pada Prisma 7 ke atas, URL koneksi diatur di `prisma.config.ts`. Sesuaikan dengan versi yang dipasang.
- Nilai rahasia tidak boleh masuk Git. `.env` ada di `.gitignore`; hanya `.env.example` yang di-commit.

### 6.3 Alur kerja harian (lokal)

```bash
# sekali di awal
supabase start                       # basis data lokal (Docker)
npm install
npx prisma migrate dev --name init   # membuat dan menerapkan migrasi

# setiap perubahan skema
# 1. edit prisma/schema.prisma
npx prisma migrate dev --name tambah_kolom_x
# 2. commit folder prisma/migrations bersama perubahan kode

# migrasi dengan SQL kustom (trigger/RLS)
npx prisma migrate dev --create-only --name enable_rls
# edit migration.sql, lalu terapkan:
npx prisma migrate dev

# data contoh
npx prisma db seed
```

Mengapa basis data lokal: `migrate dev` membutuhkan *shadow database*, dan basis data Supabase di cloud umumnya tidak cocok untuk itu. Pengembangan di Supabase lokal menghindari masalah izin dan tidak mengotori data cloud.

### 6.4 Alur rilis

| Lingkungan | Basis data | Perintah migrasi | Pemicu |
|---|---|---|---|
| Lokal | Supabase lokal (Docker) | `prisma migrate dev` | Manual oleh pengembang |
| Staging | Proyek Supabase staging | `prisma migrate deploy` | Otomatis saat merge ke `main` |
| Produksi | Proyek Supabase produksi | `prisma migrate deploy` | Otomatis setelah staging lulus, dengan persetujuan manual |

### 6.5 Aturan migrasi
1. **Jangan pernah mengedit migrasi yang sudah diterapkan** di lingkungan bersama. Buat migrasi baru.
2. Satu migrasi = satu perubahan yang bisa dijelaskan dalam satu kalimat.
3. Penamaan deskriptif (`tambah_status_bayar`, bukan `update1`).
4. Perubahan yang merusak (hapus kolom, ubah tipe) dilakukan bertahap: tambah kolom baru → salin data → ubah kode → hapus kolom lama pada migrasi terpisah.
5. Peninjauan kode wajib memeriksa isi `migration.sql`, bukan hanya `schema.prisma`.
6. `prisma migrate reset` hanya untuk lingkungan lokal.
7. Cadangan basis data produksi dipastikan sebelum migrasi yang menghapus data.

### 6.6 Daftar migrasi awal

| Migrasi | Isi |
|---|---|
| `init` | Seluruh tabel, enum, indeks dari `schema.prisma` |
| `profiles_trigger` | Fungsi dan trigger yang membuat baris `profiles` saat pengguna baru terdaftar di `auth.users`; FK `profiles.id → auth.users.id` |
| `enable_rls` | Mengaktifkan RLS pada semua tabel, membuat fungsi bantu dan kebijakan akses |

**Contoh `profiles_trigger`:**

```sql
alter table public.profiles
  add constraint profiles_id_fkey
  foreign key (id) references auth.users (id) on delete cascade;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

**Contoh `enable_rls` (ringkas):**

```sql
alter table public.bills        enable row level security;
alter table public.bill_members enable row level security;
alter table public.items        enable row level security;
alter table public.item_eaters  enable row level security;

-- Fungsi bantu (security definer agar tidak memicu rekursi kebijakan)
create or replace function public.is_bill_member(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bill_members where bill_id = b and user_id = auth.uid());
$$;

create or replace function public.is_bill_host(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bill_members
                 where bill_id = b and user_id = auth.uid() and role = 'HOST');
$$;

-- Tagihan dan menu: anggota membaca, Host menulis
create policy bills_select on public.bills
  for select using (public.is_bill_member(id));
create policy bills_write on public.bills
  for all using (public.is_bill_host(id)) with check (public.is_bill_host(id));

create policy items_select on public.items
  for select using (public.is_bill_member(bill_id));
create policy items_write on public.items
  for all using (public.is_bill_host(bill_id)) with check (public.is_bill_host(bill_id));

-- Pilihan pesanan: Peserta hanya baris miliknya, Host semua
create policy eaters_select on public.item_eaters
  for select using (
    exists (select 1 from items i where i.id = item_id and public.is_bill_member(i.bill_id)));
create policy eaters_write on public.item_eaters
  for all using (
    user_id = auth.uid()
    or exists (select 1 from items i where i.id = item_id and public.is_bill_host(i.bill_id)))
  with check (
    user_id = auth.uid()
    or exists (select 1 from items i where i.id = item_id and public.is_bill_host(i.bill_id)));

-- Anggota: setiap orang melihat barisnya sendiri, Host melihat semua
create policy members_select on public.bill_members
  for select using (user_id = auth.uid() or public.is_bill_host(bill_id));
```

Kebijakan lengkap (termasuk pembatasan perubahan `status`) ditulis pada tahap M1 dan diuji.

## 7. Autentikasi dan sesi

- Login dengan Supabase Auth (email dan Google).
- `src/lib/supabase/server.ts` membuat klien berbasis cookie untuk Server Components dan Server Actions.
- `src/middleware.ts` menyegarkan sesi dan mengarahkan pengguna yang belum login dari rute `(app)` ke `/login`.
- `getCurrentUser()` di `src/lib/auth.ts` menjadi satu-satunya jalan mengambil identitas di sisi server.
- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di kode server dan tidak pernah dikirim ke klien.

## 8. Otorisasi di lapisan aplikasi

Setiap Server Action mengikuti pola yang sama:

1. Validasi input dengan Zod.
2. Ambil pengguna saat ini.
3. Panggil kebijakan (`requireHost(billId)` atau `requireSelfOrHost(billId, userId)`).
4. Panggil layanan.
5. `revalidatePath` untuk menyegarkan tampilan.

**Contoh kebijakan:**

```ts
// src/server/policies/bill.policy.ts
export async function requireMember(billId: string, userId: string) {
  const m = await prisma.billMember.findUnique({
    where: { billId_userId: { billId, userId } },
  });
  if (!m) throw new ForbiddenError();
  return m;
}

export async function requireHost(billId: string, userId: string) {
  const m = await requireMember(billId, userId);
  if (m.role !== "HOST") throw new ForbiddenError();
  return m;
}
```

Kebijakan menjawab **403** untuk anggota tanpa izin dan **404** untuk tagihan yang tidak diikuti pengguna (agar keberadaan tagihan tidak bocor).

## 9. Kebutuhan teknis

| ID | Kebutuhan | Prioritas |
|---|---|---|
| TR-01 | Repositori tunggal dengan struktur folder bagian 4 | P0 |
| TR-02 | Skema Prisma sesuai bagian 5, dengan migrasi `init` | P0 |
| TR-03 | Trigger `profiles` dan FK ke `auth.users` sebagai migrasi | P0 |
| TR-04 | RLS aktif pada semua tabel dengan kebijakan sesuai role | P0 |
| TR-05 | Kebijakan role di `server/policies` dipanggil oleh setiap Server Action | P0 |
| TR-06 | Fungsi `split`, `settle`, `money` murni dengan unit test | P0 |
| TR-07 | Validasi variabel lingkungan saat aplikasi mulai (gagal cepat jika kurang) | P0 |
| TR-08 | Aturan ESLint untuk batas lapisan | P1 |
| TR-09 | CI: lint, tipe, unit test, `prisma validate`, dan `migrate deploy` ke staging | P1 |
| TR-10 | Seed data contoh untuk pengembangan dan demo | P1 |
| TR-11 | Uji akses per role (Host vs Peserta) pada tingkat layanan dan RLS | P0 |
| TR-12 | Skrip pemeriksaan: `prisma migrate diff` memastikan tidak ada penyimpangan skema | P2 |

## 10. Pengujian

| Jenis | Alat | Cakupan |
|---|---|---|
| Unit | Vitest | `domain/*`: pembagian item, pajak proporsional, pembulatan, transfer minimum |
| Layanan + kebijakan | Vitest + basis data uji | Peserta ditolak mengubah menu; Host diizinkan; akses tagihan orang lain ditolak |
| RLS | Skrip SQL / pengujian dengan klien Supabase ber-JWT berbeda | Peserta A tidak membaca data tagihan B; Peserta tidak menulis `LUNAS` |
| E2E | Playwright | Host membuat tagihan → Peserta bergabung → memilih → klaim → Host konfirmasi |

**Kasus uji akses minimum**
- Peserta mencoba menghapus item → ditolak.
- Peserta mencoba memilih untuk orang lain → ditolak.
- Peserta mengubah status orang lain menjadi `LUNAS` → ditolak.
- Pengguna non-anggota membuka tagihan → 404.
- Host mengubah harga setelah klaim → status direset.

## 11. CI/CD

```
push / pull request
  ├─ install
  ├─ lint + typecheck
  ├─ prisma validate
  ├─ unit test (domain)
  ├─ test layanan (basis data uji)
  └─ build

merge ke main
  ├─ prisma migrate deploy  → staging
  ├─ deploy aplikasi        → staging
  └─ e2e Playwright         → staging

rilis (persetujuan manual)
  ├─ prisma migrate deploy  → produksi
  └─ deploy aplikasi        → produksi
```

Migrasi dijalankan **sebelum** kode baru aktif. Karena itu setiap migrasi harus kompatibel mundur dengan versi kode yang sedang berjalan (lihat aturan perubahan bertahap di 6.5).

## 12. Rencana pengerjaan

| Milestone | Isi | Estimasi |
|---|---|---|
| **S1: Kerangka** | Inisialisasi Next.js, struktur folder, ESLint batas lapisan, `env.ts`, Supabase lokal | 2 hari |
| **S2: Skema dan migrasi** | `schema.prisma`, migrasi `init`, trigger profil, seed | 2 hari |
| **S3: Autentikasi** | Supabase Auth, middleware, halaman login/daftar, `getCurrentUser` | 2 hari |
| **S4: Akses** | Kebijakan role, RLS, uji akses per role | 3 hari |
| **S5: Domain** | `split`, `settle`, `money` beserta unit test | 3 hari |
| **S6: Fitur** | Alur Host, tautan undangan, alur Peserta, pembayaran | 7 hari |
| **S7: CI/CD dan poles** | Pipeline, staging, E2E, README, demo | 3 hari |

## 13. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Mengira RLS melindungi kueri Prisma | Celah akses data | Kebijakan role wajib di layanan; uji akses di tingkat layanan |
| Migrasi `migrate dev` gagal di Supabase cloud (shadow database) | Pengembangan terhambat | Kembangkan di Supabase lokal; cloud hanya `migrate deploy` |
| Dua sumber migrasi (Prisma dan Supabase CLI) bertabrakan | Skema tidak konsisten | Satu jalur: Prisma Migrate (keputusan D2, D3) |
| Koneksi basis data habis pada serverless | Galat saat trafik naik | `DATABASE_URL` lewat pooler, singleton `PrismaClient` |
| Kunci `service_role` bocor | Seluruh data terbuka | Hanya di server, tidak berawalan `NEXT_PUBLIC_`, dipindai di CI |
| Perubahan skema merusak versi kode yang berjalan | Gangguan saat rilis | Migrasi bertahap dan kompatibel mundur |

## 14. Pertanyaan terbuka

1. Apakah Realtime (perubahan pilihan antar peserta) akan memakai supabase-js langsung dari klien? Jika ya, kebijakan RLS pada `item_eaters` menjadi jalur akses utama untuk fitur itu dan harus diuji lebih ketat.
2. Apakah perlu lingkungan staging terpisah, atau cukup lokal dan produksi untuk proyek portofolio?
3. Apakah ORM cadangan dibutuhkan untuk kueri yang rumit, atau cukup `prisma.$queryRaw` bila diperlukan?
4. Versi Prisma dan Next.js yang dipakai: pastikan konfigurasi URL koneksi (bagian 6.2) dan perintah mengikuti dokumentasi versi tersebut sebelum mulai.

## 15. Lampiran

- `PRD.md`: kebutuhan produk, role, dan alur pengguna.
- Prototipe interaktif dua role dan diagram swimlane dari sesi sebelumnya.
