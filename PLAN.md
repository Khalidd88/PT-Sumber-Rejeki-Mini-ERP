# PLAN — Eksekusi Sprint Build (Backend & Frontend Paralel)

## Track A: Backend (Dikerjakan Mas di `backend/`)
- [x] **Phase 1 — Pure Python Core Engine**
  - [x] Buat `modul_a.py` (harga bertingkat, diskon volume, cek batas kredit, buat transaksi, laporan terlaris, analisis margin).
  - [x] Buat `modul_b.py` (kurangi stok anti-minus, Haversine, rekomendasi & eksekusi mutasi, catat bayar, komisi 2%, umur piutang, retur).
  - [x] Buat `data_uji.py` dengan seluruh skenario uji PDF dan jalankan `python data_uji.py` hingga 100% PASS.
- [x] **Phase 2 — Database & Seeding (Neon DB)**
  - [x] Setup `database.py` (SQLAlchemy + `pool_pre_ping=True` + fallback SQLite via `.env`).
  - [x] Buat `models.py` (8 tabel: `users, gudang, produk, stok_gudang, pelanggan, transaksi, detail_transaksi, mutasi_stok`).
  - [x] Buat `seed.py` (3 gudang Jabodetabek berkoordinat asli, 6 produk snack, 5 pelanggan, 2 akun login: `admin` & `distributor`) dan jalankan seed ke Neon DB.
- [x] **Phase 3 — FastAPI Layer**
  - [x] Buat `schemas.py` (Pydantic request/response sesuai Kontrak API di `PRD.md`).
  - [x] Buat `api.py` dengan `CORSMiddleware` (`http://localhost:5173`), adapter DB -> `modul_a`/`modul_b`, dan endpoint `/api/system/run-tests`.
  - [x] Buat `main.py` sebagai fallback CLI sederhana.
  - [x] Verifikasi seluruh endpoint di `http://localhost:8000/docs` (terverifikasi otomatis via `pytest backend/test_api.py`).

## Track B: Frontend (Dikerjakan Partner di `frontend/`)
- [x] **Phase 1 — Setup & Peta 3D**
  - [x] Init React + Vite + TypeScript + Tailwind CSS + Lucide + Recharts + `maplibre-gl`.
  - [x] Setup `src/lib/api.ts` (Axios ke `http://localhost:8000` dengan fallback mock data sementara).
  - [x] Bangun komponen Peta 3D (`OpenFreeMap` + `fill-extrusion` gedung 3D + rute OSRM).
- [x] **Phase 2 — Halaman Utama**
  - [x] Login 2 Portal + Quick Role Switcher di sidebar.
  - [x] Command Center (KPI, Recharts terlaris/margin, mini-map).
  - [x] Smart POS Split-Screen (live diskon, progress bar tier, alert kredit, modal mutasi 3D).
  - [x] Radar Piutang, Retur & Leaderboard Komisi Sales.
  - [x] System Verification (Test Runner UI) & Portal Mitra Distributor.

## Track C: Integrasi & QA Bersama
- [ ] Sambungkan `frontend/src/lib/api.ts` ke backend asli tanpa mock data.
- [ ] Uji end-to-end 1 alur demo penuh (Order Distributor -> Stok Kurang -> Mutasi 3D -> Bayar Parsial -> Lunas -> Komisi Naik).
- [ ] Audit ulang `modul_a.py` & `modul_b.py` (≤30 baris/fungsi, docstring, tanpa variabel global) + tulis 3 catatan code review untuk laporan.