# Sistem desain Patungan

UI UX Pro Max merekomendasikan pola **Product Demo + Features**, gaya **Flat Design**, dan pasangan huruf editorial bertema kuliner. Landing page menampilkan contoh bagian tagihan di atas foto meja makan, langkah penggunaan, dan pintu masuk untuk Host serta Peserta. Layar transaksi memakai sistem visual yang sama dengan tata letak yang lebih ringkas.

## Token utama

Token di `src/app/globals.css` menjadi acuan implementasi.

| Token | Nilai | Penggunaan |
| --- | --- | --- |
| `--paper` | `#f9f5ed` | Latar halaman |
| `--surface` | `#fffdf8` | Kartu, formulir, dan struk |
| `--ink` | `#29271f` | Teks utama |
| `--muted` | `#5e5a50` | Teks pendukung |
| `--accent` | `#a13c2b` | Tombol utama dan judul aksen |
| `--accent-dark` | `#78281e` | Hover tombol, kesalahan, dan total |
| `--control` | `#968571` | Tepi input dan tombol sekunder |
| `--green` | `#2e624c` | Status lunas dan tagihan terkunci |

- Georgia untuk judul editorial dan jenis huruf sistem untuk isi, data, serta formulir. Font tersedia secara lokal untuk pratinjau tanpa unduhan font.
- Tampilkan label status pembayaran bersama warna. Nominal memakai pemformatan rupiah, dengan angka tabular bila ditampilkan sejajar.
- Pertahankan satu aksi utama tiap bagian. Pakai garis tepi untuk aksi sekunder, fokus keyboard terlihat, dan dialog native untuk tambah, edit, serta hapus item.
- Susun hero dan panel transaksi dalam satu kolom pada layar sempit. Hormati preferensi reduced motion.

## Foto

[Foto meja makan](../../public/meja-patungan.webp) dibuat dengan alat ImageGen bawaan. Prompt berikut digunakan untuk gambar hero.

> Photorealistic natural editorial food photograph, horizontal 4:3, for the landing page of an Indonesian itemized restaurant bill-sharing app. Overhead three-quarter view of a lively small shared meal on a honey-toned wooden table in a modern Indonesian warung at late lunch. Close but spacious composition: a glazed ceramic plate with nasi ayam bakar and sambal, another plate of crispy tofu and green herbs, iced teas with natural condensation, candid hands reaching in from the top or sides to pass food, linen napkins. Direct warm window light and authentic soft shadows, with vivid chili reds, leafy greens and natural wood. Arrange the food and hands across the upper half and middle, leaving quiet wood in the lower right for a website card. Premium independent food magazine photography, appetizing real food and human detail, analog grain, no text or logos, no UI, no borders.
