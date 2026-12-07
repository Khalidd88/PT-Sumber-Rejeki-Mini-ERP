<div align="center">

# PT Sumber Rejeki — Enterprise Mini-ERP & 3D Logistics Command

**Tugas Akhir / UAS Algoritma & Pemrograman — Studi Kasus 5**  
Program Studi Sistem Informasi · Universitas Esa Unggul

<p>
  <img src="https://img.shields.io/badge/Python-3.12%2B-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.12+" />
  <img src="https://img.shields.io/badge/FastAPI-0.165-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0F172A" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/MapLibre_GL-3D-396CB0?style=for-the-badge&logo=maplibre&logoColor=white" alt="MapLibre GL 3D" />
  <img src="https://img.shields.io/badge/Neon-PostgreSQL-00E599?style=for-the-badge&logo=postgresql&logoColor=0F172A" alt="Neon PostgreSQL" />
</p>

</div>

---

## Ringkasan Sistem & Kapabilitas Utama

**PT Sumber Rejeki Mini-ERP** memisahkan logika bisnis inti dalam **Pure Python 3 Core Engine** (`modul_a.py` & `modul_b.py` tanpa ketergantungan framework eksternal) dari lapisan **FastAPI + Neon PostgreSQL** dan antarmuka **React + TypeScript + MapLibre 3D**.

| Modul / Fitur | Kapabilitas Utama |
| --- | --- |
| **Tiered Pricing & Diskon Volume** | Harga bertingkat otomatis berdasarkan level pelanggan (**Ritel** `100%`, **Grosir** `95%`, **Distributor** `90%`), ditambah diskon volume transaksi (`>= 100` unit **5%**, `>= 500` unit **8%**) dan peringatan otomatis saat melewati `batas_kredit`. |
| **3D Logistics Map (Uber-Style)** | Visualisasi peta 3D **MapLibre GL + OpenFreeMap** dengan layer gedung `fill-extrusion` terinterpolasi & pencahayaan arah (`setLight`), radar pulse merah pada gudang berstatus stok kritis, pencarian gudang terdekat berbasis **Haversine**, serta rute jalan raya **OSRM 3-layer** lengkap dengan animasi truk real-time. |
| **Smart POS Split-Screen** | Katalog produk & pemilih gudang di sisi kiri dengan struk simulasi live (`POST /api/transaksi/simulasi`), progress bar tier diskon volume, alert kredit, dan modal rekomendasi mutasi 3D bila stok gudang asal kurang. |
| **Piutang, Retur & Komisi Sales** | Pelacakan umur piutang termin 30 hari, pembayaran parsial/lunas (`POST /api/piutang/{no_trx}/bayar`), modal retur tervalidasi item transaksi (`GET /api/transaksi/{no_trx}` & `POST /api/retur`) yang mengembalikan stok ke gudang, serta komisi **2%** khusus transaksi lunas (mengecualikan self-order `PORTAL_MITRA`). |
| **Portal Mitra B2B & Test Runner** | Portal khusus mitra (`PLG-03`) untuk pemantauan plafon kredit, self-order harga distributor, pengajuan retur, serta halaman **System Verification** yang mengeksekusi `backend/data_uji.py` secara live via `POST /api/system/run-tests`. |

---

## Arsitektur Sistem

```mermaid
flowchart LR
    subgraph Client["Frontend (React + Vite + TypeScript)"]
        UI["7 Halaman UI & Quick Role Switcher"]
        Map3D["WarehouseMap3D (MapLibre GL + OSRM)"]
        ApiClient["Typed Axios Client (src/lib/api.ts)"]
    end

    subgraph Server["Backend (FastAPI + Pure Python 3)"]
        FastAPI["FastAPI Adapter (backend/api.py)"]
        CoreA["modul_a.py (Harga, Diskon, Kredit, Margin)"]
        CoreB["modul_b.py (Stok Anti-Minus, Haversine, Piutang, Retur, Komisi)"]
        TestSuite["data_uji.py (Live Test Runner F1-F6)"]
    end

    subgraph Infra["Database & Geospatial Services"]
        Neon[("Neon PostgreSQL (8 Tabel ORM)")]
        OFM["OpenFreeMap Vector Tiles (3D Buildings)"]
        OSRM["OSRM Public Routing API"]
    end

    UI --> ApiClient
    Map3D --> OFM
    Map3D --> OSRM
    ApiClient -->|REST JSON / HTTP| FastAPI
    FastAPI --> CoreA
    FastAPI --> CoreB
    FastAPI --> TestSuite
    FastAPI -->|SQLAlchemy + NullPool| Neon
```

---

## Struktur Direktori Repositori

```text
.
├── AGENTS.md                  # Panduan batas kerja & kontrak integrasi frontend
├── HANDOFF_FRONTEND.md        # Spesifikasi endpoint, Peta 3D, dan 7 halaman UI
├── openapi.json               # Skema OpenAPI 3.1.0 diekspor dari backend.api:app
├── PLAN.md & PRD.md           # Dokumen perencanaan sprint & spesifikasi bisnis
├── .polish.json               # Aturan design system Light Mode & anti-slop UI
├── backend/
│   ├── modul_a.py             # Core Engine Pure Python: harga, diskon, kredit, laporan
│   ├── modul_b.py             # Core Engine Pure Python: stok, Haversine, mutasi, piutang, komisi, retur
│   ├── data_uji.py            # Suite pengujian F1-F6 (minimal 2 assert per fitur)
│   ├── database.py            # Koneksi SQLAlchemy (Neon Postgres NullPool / fallback SQLite)
│   ├── models.py              # 8 tabel ORM (users, gudang, produk, stok_gudang, pelanggan, transaksi, detail_transaksi, mutasi_stok)
│   ├── schemas.py             # Skema request/response Pydantic v2
│   ├── seed.py                # Seeder idempoten data PT Sumber Rejeki Jabodetabek
│   ├── api.py                 # FastAPI REST endpoints & adapter ke Core Engine
│   ├── main.py                # Fallback menu CLI konsol
│   ├── test_api.py            # Pengujian integrasi FastAPI (pytest + SQLite terisolasi)
│   └── requirements.txt       # Daftar dependensi Python backend
└── frontend/
    ├── index.html             # Google Fonts (Plus Jakarta Sans & JetBrains Mono)
    ├── vite.config.ts         # Konfigurasi Vite + Tailwind CSS v4
    └── src/
        ├── App.tsx            # Router terproteksi berbasis role (INTERNAL / MITRA)
        ├── context/AuthContext.tsx
        ├── lib/               # api.ts (Axios client) & format.ts (Rupiah, km, angka)
        ├── types/api.ts       # Tipe TypeScript 1:1 sesuai openapi.json
        ├── components/        # AppLayout.tsx (Quick Role Switcher) & WarehouseMap3D.tsx
        └── pages/             # LoginPage, CommandCenterPage, SmartPosPage, WarehouseMapPage, FinancePage, VerificationPage, MitraPortalPage
```

---

## Quick Start & Verifikasi

### 1. Menjalankan Backend (`FastAPI`)
Pastikan virtual environment `backend/.venv` sudah terpasang dan `.env.local` / `.env` berisi `DATABASE_URL` (atau biarkan kosong untuk fallback SQLite lokal):
```bash
# Seed data awal (opsional bila belum pernah dijalankan)
backend/.venv/bin/python backend/seed.py

# Jalankan server API di port 8000
backend/.venv/bin/uvicorn backend.api:app --reload --port 8000
```
- Swagger UI: `http://localhost:8000/docs`

### 2. Menjalankan Frontend (`React + Vite`)
```bash
npm --prefix frontend install
npm --prefix frontend run dev
```
- Aplikasi Web: `http://localhost:5173`

### 3. Perintah Verifikasi
```bash
# Uji Core Engine Pure Python (F1-F6)
backend/.venv/bin/python backend/data_uji.py

# Uji seluruh endpoint FastAPI (terisolasi SQLite sementara)
backend/.venv/bin/pytest backend/test_api.py -v

# Verifikasi type-check & production bundle frontend
npm --prefix frontend run build
```

---

## Kredensial Demo (`backend/seed.py`)

| Portal / Role | Username | Password | `id_pelanggan` | Akses Utama |
| --- | --- | --- | --- | --- |
| **Portal Internal** (`INTERNAL`) | `admin` | `123` | `null` | Command Center, Smart POS, Peta 3D Gudang, Piutang/Retur/Komisi, Verifikasi Sistem |
| **Portal Mitra B2B** (`MITRA`) | `distributor` | `123` | `PLG-03` | Katalog Harga Distributor (90%), Sisa Batas Kredit, Self-Order, Riwayat Tagihan & Retur |

*(Tersedia tombol **Login Demo 1-Klik** pada halaman Login dan **Quick Role Switcher** permanen di sidebar untuk beralih portal secara instan.)*

---

## Tim Pengembang

<table align="center">
  <tr>
    <td align="center" width="320">
      <a href="https://github.com/Khalidd88">
        <img src="https://avatars.githubusercontent.com/Khalidd88" width="96" height="96" alt="Khalid Luhur Pambudi" style="border-radius:50%;" /><br />
        <strong>Khalid Luhur Pambudi</strong>
      </a><br />
      <sub>NIM: <code>20260803036</code> · <a href="https://github.com/Khalidd88">@Khalidd88</a></sub><br />
      <em>Lead Architect, Core Python Engine &amp; FastAPI Backend</em>
    </td>
    <td align="center" width="320">
      <a href="https://github.com/rafiddipa2-lang">
        <img src="https://avatars.githubusercontent.com/rafiddipa2-lang" width="96" height="96" alt="Mochamad Rafid Pradipa" style="border-radius:50%;" /><br />
        <strong>Mochamad Rafid Pradipa</strong>
      </a><br />
      <sub>NIM: <code>20260801088</code> · <a href="https://github.com/rafiddipa2-lang">@rafiddipa2-lang</a></sub><br />
      <em>Frontend Engineering, 3D Map Visualization &amp; QA</em>
    </td>
  </tr>
</table>
