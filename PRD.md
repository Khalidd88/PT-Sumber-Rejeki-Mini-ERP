# PRD — Sistem Penjualan Distributor & Ritel (PT Sumber Rejeki)

## 1. Ringkasan Proyek
Aplikasi Mini-ERP + Portal Order B2B untuk Studi Kasus 5 mata kuliah Algoritma & Pemrograman. Menggunakan arsitektur terpisah: **Core Engine Pure Python 3** untuk kepatuhan rubrik akademik, dibungkus **FastAPI + Neon DB (PostgreSQL)** di backend, dan **React + Vite + MapLibre 3D** di frontend.

## 2. Tech Stack & Arsitektur
- **Backend (`backend/`)**: Python 3, FastAPI, Uvicorn, SQLAlchemy, Pydantic, Neon DB (`psycopg2-binary`) dengan fallback SQLite lokal.
- **Frontend (`frontend/`)**: React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, Recharts, MapLibre GL JS (OpenFreeMap 3D + OSRM Routing).

## 3. Aturan Ketat Rubrik Akademik (WAJIB DIPATUHI AI)
- Seluruh logika bisnis inti wajib berada di `backend/modul_a.py` dan `backend/modul_b.py` dalam **Pure Python 3** (hanya pustaka standar: `math`, `datetime`, dll. — DILARANG import SQLAlchemy/FastAPI di dua file ini).
- Setiap fungsi di `modul_a.py` dan `modul_b.py` maksimal ~30 baris, mengerjakan satu tugas, memiliki docstring satu kalimat, dan tidak boleh mengubah variabel global (data lewat parameter dan `return`).
- `backend/data_uji.py` wajib berisi minimal 2 skenario `assert` per fitur (F1–F6) termasuk kasus batas/salah.
- `backend/main.py` tetap disediakan sebagai fallback menu CLI sederhana.

## 4. Peran Pengguna (2 Portal Login + Quick Role Switcher)
1. **Portal Internal (`INTERNAL`)**: Admin, Gudang & Sales PT Sumber Rejeki — akses penuh Command Center, Smart POS, Peta 3D Mutasi, Piutang, Komisi, Laporan, dan System Verification (Test Runner).
2. **Portal Mitra (`MITRA`)**: Pelanggan B2B (Distributor/Grosir) — akses katalog harga khusus levelnya, cek sisa batas kredit, self-order, riwayat tagihan, dan ajukan retur.

## 5. Aturan Bisnis & Fitur Wajib
- **F1 (Master Data)**: CRUD produk (`kode, nama, harga_modal, harga_ritel, reorder_point`), gudang (`kode, nama, lat, lng`), dan pelanggan (`id, nama, tipe, batas_kredit, lat, lng`).
- **F2 (Harga Bertingkat & Transaksi)**:
  - Level harga: Ritel = 100%, Grosir = 95%, Distributor = 90% dari `harga_ritel`.
  - Diskon volume per transaksi: `>= 100` unit diskon 5%, `>= 500` unit diskon 8%.
  - *Nilai Plus*: Peringatan otomatis jika transaksi kredit melewati `batas_kredit`.
- **F3 (Stok Multi-Gudang & Peta 3D)**:
  - Stok tidak boleh negatif. Jika stok gudang asal kurang, sistem mencari gudang terdekat yang stoknya cukup menggunakan rumus **Haversine** (di `modul_b.py`) dan menawarkan mutasi stok dengan visualisasi rute 3D di MapLibre.
  - Indikator warna gudang berdasarkan `reorder_point`.
- **F4 (Piutang & Retur)**:
  - Ritel wajib tunai (`status = Lunas`). Grosir & Distributor memakai termin kredit 30 hari.
  - Mendukung pembayaran parsial/cicilan hingga lunas serta pencatatan umur piutang.
  - *Nilai Plus*: Retur penjualan yang mengembalikan stok ke gudang.
- **F5 (Komisi Salesman)**: 2% khusus dari total nilai transaksi yang statusnya sudah **Lunas**.
- **F6 (Laporan & Verifikasi)**: Produk terlaris, penjualan per salesman, umur piutang, *Nilai Plus* analisis margin per produk, serta tombol Live Test Runner yang mengeksekusi `data_uji.py`.

## 6. Kontrak API Bersama (`http://localhost:8000`)
- `POST /api/auth/login` -> `{ user_id, nama, role, id_pelanggan }`
- `GET/POST /api/produk`, `GET/POST /api/pelanggan`, `GET /api/gudang`
- `POST /api/transaksi/simulasi` & `POST /api/transaksi`
- `GET /api/gudang/map-status`
- `POST /api/mutasi/rekomendasi` & `POST /api/mutasi/eksekusi`
- `GET /api/piutang` & `POST /api/piutang/{no_trx}/bayar`
- `POST /api/retur` & `GET /api/komisi`
- `GET /api/laporan/ringkasan` & `POST /api/system/run-tests`

## 7. Non-Goals (Di Luar Ruang Lingkup)
- Tidak menggunakan JWT/OAuth kompleks (cukup login sederhana ke DB + Quick Switcher untuk demo).
- Tidak ada live GPS tracking kurir real-time (peta 3D fokus pada lokasi gudang, toko, dan rute mutasi).