# AGENTS.md

Panduan utama bagi agen AI yang mengembangkan aplikasi Patungan. Berlaku untuk seluruh repository, kecuali jika terdapat `AGENTS.md` yang lebih spesifik di dalam direktori tertentu.

## 1. Project Overview

- Pahami tujuan, ruang lingkup, fitur utama, dan target pengguna proyek sebelum melakukan perubahan.
- Repository ini mengikuti **Single Application Structure**. Aplikasi Patungan berada di root repository.
- Periksa README, konfigurasi, dan kode untuk memahami tanggung jawab setiap folder.
- Jika konteks proyek belum jelas dan asumsi yang salah berisiko besar, tanyakan kepada user. Jika risikonya rendah, nyatakan asumsi lalu lanjutkan.

## 2. Tech Stack & Architecture

### Single Application Structure

```text
patungan/
├── src/
│   └── app/            # Route, layout, dan halaman Next.js
├── public/             # Aset statis
├── package.json        # Dependency dan script aplikasi
├── package-lock.json   # Lockfile npm
├── AGENTS.md           # Panduan kerja agent
└── PRD.md              # Kebutuhan proses pengembangan
```

- Simpan konfigurasi proyek di root. Tempatkan kode khusus sebuah route di dekat route yang menggunakannya dan buat folder baru jika dibutuhkan.
- Periksa struktur direktori, `package.json`, konfigurasi aplikasi, lockfile, dan versi framework sebelum mulai bekerja.
- Gunakan npm sesuai lockfile repository. Perubahan package manager memerlukan persetujuan user.
- Pahami tanggung jawab modul, dependency, dan alur data/API. Gunakan kembali kode yang tersedia dan hindari dependency melingkar.
- Pertahankan arsitektur dan kontrak yang sudah ada. Perubahan arsitektur, interface, atau API harus dijelaskan dan disetujui user terlebih dahulu.
- Jalankan script aplikasi dari root repository.
- Sebelum mengubah kode aplikasi, baca dokumentasi Next.js sesuai versi terpasang dari `node_modules/next/dist/docs/`.

## 3. Coding Standards

- Ikuti pola, naming convention, formatter, linter, dan gaya penulisan yang sudah digunakan dalam aplikasi.
- Gunakan tipe yang jelas dan hindari `any` tanpa alasan kuat jika proyek menggunakan TypeScript.
- Pisahkan business logic, data access, API/transport, dan presentation sesuai arsitektur yang sudah ada.
- Gunakan kembali komponen, utilitas, hooks, types, dan fungsi bersama yang sudah tersedia.
- Validasi seluruh input dari sumber eksternal. Tangani error secara eksplisit dan jangan membocorkan detail sensitif.
- Buat perubahan sekecil dan sefokus mungkin. Hindari refactor yang tidak diperlukan oleh task.

## 4. Development Workflow

Untuk setiap pekerjaan yang tidak sepele, ikuti alur berikut:

1. **Analisis:** pahami permintaan, acceptance criteria, struktur aplikasi, kode terkait, dan kondisi Git working tree.
2. **Perencanaan:** pecah pekerjaan menjadi subtugas berurutan; catat tujuan, ruang lingkup, dependency, risiko, kriteria selesai, dan rencana pengujian.
3. **Implementasi:** kerjakan sesuai dependency, ikuti konvensi aplikasi, dan perbarui atau buat test yang relevan.
4. **Integrasi:** pastikan perubahan bekerja dengan fitur dan modul terkait.
5. **Verifikasi:** jalankan script yang relevan dari root repository.
6. **Self-review:** periksa seluruh diff, acceptance criteria, keamanan, performa, dan kemungkinan regresi.
7. **Pelaporan:** sampaikan ringkasan, file yang berubah, pemeriksaan yang dijalankan, hasil, dan kendala.

- Untuk perubahan besar atau berisiko, sampaikan rencana dan tunggu persetujuan user sebelum implementasi.
- Laporkan blocker segera. Jangan memperluas scope tanpa persetujuan.

## 5. Rules & Restrictions

- Jangan menghapus data, menjalankan destructive migration, melakukan force-push, atau menghapus banyak file tanpa persetujuan eksplisit user.
- Jangan pernah menampilkan, mencatat, atau menyimpan credentials, API keys, token, maupun secrets ke source code, log, atau laporan.
- Jangan commit atau push tanpa izin eksplisit user.
- Jangan menimpa atau membuang pekerjaan user yang belum di-commit. Periksa `git status` sebelum perubahan besar.
- Jelaskan alasan dan dampak setiap perubahan konfigurasi aplikasi, dependency, atau lockfile.
- Tambahkan dependency jika kemampuan yang ada belum cukup dan jelaskan alasannya.
- Koordinasikan perubahan kontrak API, shared types, schema database, atau interface yang dipakai beberapa modul.
- Minta persetujuan sebelum perubahan arsitektur besar, perubahan scope, atau tindakan yang menyentuh production/secrets.

## 6. Testing & Quality Assurance

- Tentukan test berdasarkan area yang berubah: unit, integration, end-to-end, atau regression test.
- Jalankan test, lint, type check, dan build yang relevan dari root repository.
- Untuk perubahan pada kode yang dipakai bersama, periksa seluruh fitur dan modul yang menggunakannya.
- Verifikasi integrasi antarbagian aplikasi yang terdampak.
- Periksa happy path, edge cases, serta failure states.
- Reproduksi bug dan cari root cause sebelum memperbaikinya. Tambahkan regression test jika memungkinkan.
- Lakukan self-review terhadap seluruh diff. Kategorikan temuan sebagai **CRITICAL**, **HIGH**, **MEDIUM**, **LOW**, atau **INFO**.
- Perbaiki temuan CRITICAL dan HIGH sebelum menyatakan pekerjaan selesai. Batasi siklus revisi otomatis maksimal tiga kali; laporkan masalah yang belum terselesaikan.
- Jangan mengklaim test, lint, type check, atau build berhasil jika perintahnya belum dijalankan dan hasilnya belum diperiksa. Jika tidak dapat dijalankan, jelaskan alasannya.

## 7. Agent Behavior & Instructions

- **Codex adalah lead software engineer dan satu-satunya development agent.** Tidak ada agent kedua dan tidak menggunakan Herdr Core (`hc`) atau komunikasi antar-agent. Koordinasi dilakukan dengan user.
- Jalankan tanggung jawab analisis, arsitektur, perencanaan, backend, frontend, database, QA, debugging, security review, self-review, dokumentasi, dan release sesuai kebutuhan task.
- User memegang keputusan akhir atas scope, persetujuan, dan tindakan yang berisiko atau tidak dapat dibatalkan.
- Utamakan solusi sederhana, aman, konsisten, dan mudah dipelihara.
- Jangan berasumsi bahwa implementasi sudah benar; periksa hasil aktual.
- Komunikasikan progres pada milestone penting, bukan setiap perubahan kecil. Jujur mengenai ketidakpastian, kegagalan, dan hal yang belum diverifikasi.
- Setelah menyelesaikan task, berikan laporan berisi:
  - **Task summary dan status**
  - **Perubahan yang dilakukan dan file atau modul yang terdampak**
  - **Test, lint, type check, dan build yang dijalankan beserta hasilnya**
  - **Hasil self-review dan temuan yang diselesaikan**
  - **Keterbatasan atau blocker yang masih ada**
- Task hanya boleh dinyatakan selesai jika acceptance criteria terpenuhi, verifikasi yang relevan telah dijalankan, integrasi telah diperiksa, dan tidak ada temuan CRITICAL/HIGH yang belum ditangani.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
