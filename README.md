# Dapur Usil: API + web (Express + PostgreSQL)

Web (index.html, sistem.html, dll. di root) dan API (`server.js`) jalan dari satu server, jadi tidak ada masalah CORS.

## Cara menjalankan
1. Pasang Node.js (v18+). Pastikan PostgreSQL jalan dan database `dapur_usil` sudah ada.
2. Di folder ini:
   ```
   npm install
   copy .env.example .env      (Windows)   /   cp .env.example .env   (Mac/Linux)
   ```
3. Isi `.env`: `DB_PASSWORD` (password postgres), dan `JWT_SECRET` (teks acak panjang).
4. `npm run setup` membuat tabel yang belum ada, mengisi data contoh dari laporan, memperlebar kolom `users.password` ke VARCHAR(100), dan mengubah semua password plaintext jadi hash bcrypt.
5. `npm start`, lalu buka http://localhost:3000

Login contoh: `admin` / `admin123`, `dina` / `dina123`.

## Endpoint
| Method | Path | Keterangan |
|---|---|---|
| POST | /api/register | buat akun (password di-hash) |
| POST | /api/login | mengembalikan token JWT (8 jam) |
| GET | /api/items | daftar barang (join 6 tabel) |
| POST | /api/items | tambah: buat `penerimaan` + `detail_penerimaan`, serta supplier/jenis/barang bila belum ada |
| PUT | /api/items/:id | ubah (id = `no_penerimaan|kode_barang`) |
| DELETE | /api/items/:id | hapus; penerimaan ikut terhapus bila detailnya habis |

Semua `/api/items` butuh header `Authorization: Bearer <token>`.

## Aturan dan batasan
- Quantity ditulis `angka satuan`, misalnya `20 kg`. Kolom `jumlah` bertipe INTEGER, jadi desimal (2,5 kg) ditolak.
- Jenis yang sudah ada dengan kategori lain ditolak (409), begitu juga nama barang yang sudah terdaftar dengan jenis lain.
- Setiap barang yang ditambah dibuat sebagai penerimaan baru (PN005, dst.). Penerimaan dengan banyak barang dari data laporan tetap tampil, satu baris per barang.
- Tanggal diambil dari `penerimaan.tanggal` (hari input). Edit tidak mengubah tanggal.
- Ini untuk tugas/lokal. Sebelum dipasang ke internet butuh HTTPS, pembatasan percobaan login, dan `JWT_SECRET` yang kuat.

## Online: web di GitHub Pages + API + database di internet
1. **Database:** buat project PostgreSQL gratis di Neon atau Supabase, salin connection string-nya (`postgresql://...`).
2. **API:** deploy repo ini sebagai Web Service di Render (Build: `npm install`, Start: `npm start`). Isi Environment: `DATABASE_URL`, `JWT_SECRET`, `ALLOWED_ORIGIN=https://<username>.github.io`.
3. **Isi tabel sekali:** di komputermu, buat `.env` berisi `DATABASE_URL` yang sama lalu `npm run setup`.
4. **Web:** isi `config.js` dengan `window.API_BASE = "https://<nama-api>.onrender.com";`, lalu aktifkan GitHub Pages (branch main, folder root).
Catatan: layanan gratis Render tidur bila sepi, jadi permintaan pertama bisa lambat (puluhan detik).
