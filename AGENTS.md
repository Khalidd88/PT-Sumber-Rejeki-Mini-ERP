# AGENTS.md — Panduan AI Coding Agent (Frontend Track B)

Dokumen ini adalah instruksi wajib bagi AI coding agent yang mengerjakan **Track B: Frontend** di repositori ini.

## 1. Batas Wilayah Kerja (WAJIB DIPATUHI)
- **Seluruh kode Frontend WAJIB dibangun di dalam folder `frontend/`** menggunakan **React + Vite + TypeScript + Tailwind CSS** (+ Lucide Icons, Recharts, `maplibre-gl`).
- **DILARANG KERAS mengubah, menghapus, atau memindahkan file apa pun di dalam folder `backend/`**. Backend (Pure Python Core Engine, Neon DB, FastAPI) sudah 100% selesai dan terverifikasi.
- Gunakan **`openapi.json`** di root repo dan **`HANDOFF_FRONTEND.md`** sebagai sumber kebenaran tunggal (*single source of truth*) untuk seluruh tipe data dan endpoint API.

## 2. Cara Menjalankan Backend Lokal
Sebelum menguji integrasi frontend, jalankan server FastAPI dari root proyek:
```bash
backend/.venv/bin/uvicorn backend.api:app --reload --port 8000
```
- Base URL API: `http://localhost:8000`
- Swagger Docs: `http://localhost:8000/docs`
- CORS sudah mengizinkan origin `http://localhost:5173` dan `http://127.0.0.1:5173`.

## 3. Kredensial Login Demo (`backend/seed.py`)
| Portal / Role | Username | Password | `id_pelanggan` |
| --- | --- | --- | --- |
| Portal Internal (`INTERNAL`) | `admin` | `123` | `null` |
| Portal Mitra (`MITRA`) | `distributor` | `123` | `"PLG-03"` |

## 4. Kontrak API & Skema
Lihat rincian lengkap request/response JSON pada [HANDOFF_FRONTEND.md](./HANDOFF_FRONTEND.md) dan skema formal di [openapi.json](./openapi.json). Pastikan nama field persis sama (contoh penting: `kode_gudang_asal`, `qty_dibutuhkan`, dan `jumlah_bayar`).

## 5. Checklist Update
Setelah menyelesaikan setiap phase di Track B, perbarui status `[x]` pada bagian **Track B: Frontend** di `PLAN.md`.
