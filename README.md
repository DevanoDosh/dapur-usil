# Dapur Usil — Sistem Gudang Bahan Restoran

Web landing 3D (animasi gudang dan truk sebagai latar tetap) plus sistem pencatatan stok gudang.

- `index.html` — halaman utama: animasi logo pembuka, latar 3D (Three.js), tombol "Masuk sistem"
- `sistem.html` — login kaca dua panel dan sistem gudang (Food dan Non Food), data di localStorage
- `scene.glb.part0..3` — scene 3D (file glb dipecah, digabung otomatis oleh index.html), `meta.js` — metadata animasi
- `logo.png`, `logo2.png` — logo

Akun awal: username `admin`, password `admin123` (contoh saja, jangan pakai password asli).

Jalankan lokal dengan server statis, misalnya `python -m http.server`, lalu buka `http://localhost:8000`.
