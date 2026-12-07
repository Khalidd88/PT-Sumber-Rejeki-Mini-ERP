# HANDOFF_FRONTEND.md — Spesifikasi Integrasi Frontend PT Sumber Rejeki

Dokumen ini berisi seluruh kontrak API (diekstrak dari `backend/schemas.py` & `openapi.json`), spesifikasi Peta 3D MapLibre, dan rancangan 7 halaman UI untuk **Track B: Frontend** (`frontend/`).

---

## 1. Setup & Aturan Umum
- **Folder kerja**: `frontend/` (React + Vite + TypeScript + Tailwind CSS + shadcn/ui + Lucide Icons + Recharts + `maplibre-gl`).
- **DILARANG mengubah folder `backend/`**.
- **Base URL Backend**: `http://localhost:8000` (jalankan dengan `backend/.venv/bin/uvicorn backend.api:app --reload`).
- **Kredensial Demo (`backend/seed.py`)**:
  - `INTERNAL`: `username: "admin"`, `password: "123"` (`id_pelanggan: null`)
  - `MITRA`: `username: "distributor"`, `password: "123"` (`id_pelanggan: "PLG-03"`)

---

## 2. Kontrak API Lengkap (`backend/schemas.py` & `openapi.json`)

### A. Auth
- **`POST /api/auth/login`**
  - Request: `{ "username": string, "password": string }`
  - Response: `{ "user_id": number, "nama": string, "role": "INTERNAL" | "MITRA", "id_pelanggan": string | null }`

### B. Master Data
- **`GET /api/produk`**
  - Response: `Array<{ "kode": string, "nama": string, "harga_modal": number, "harga_ritel": number, "reorder_point": number }>`
- **`POST /api/produk`**
  - Request: `{ "kode": string, "nama": string, "harga_modal": number, "harga_ritel": number, "reorder_point": number }`
  - Response: `ProdukOut`
- **`GET /api/pelanggan`**
  - Response: `Array<{ "id": string, "nama": string, "tipe": "Ritel" | "Grosir" | "Distributor", "batas_kredit": number, "lat": number, "lng": number }>`
- **`POST /api/pelanggan`**
  - Request: `{ "id": string, "nama": string, "tipe": string, "batas_kredit": number, "lat": number, "lng": number }`
  - Response: `PelangganOut`
- **`GET /api/gudang`**
  - Response: `Array<{ "kode": string, "nama": string, "lat": number, "lng": number }>`

### C. Peta 3D & Mutasi Stok
- **`GET /api/gudang/map-status`**
  - Response:
    ```json
    [
      {
        "kode": "GDG-JKT",
        "nama": "Gudang Pusat Jakarta",
        "lat": -6.2088,
        "lng": 106.8456,
        "status_warna": "yellow",
        "total_stok": 360,
        "stok_produk": [
          {
            "kode_produk": "SNK-01",
            "nama_produk": "Keripik Singkong Balado 250g",
            "qty": 35,
            "reorder_point": 50,
            "status_stok": "menipis"
          }
        ]
      }
    ]
    ```
  - Nilai `status_warna`: `"green"` (aman), `"yellow"` (menipis `<= reorder_point`), `"red"` (ada produk `qty === 0`).
- **`POST /api/mutasi/rekomendasi`**
  - Request: `{ "kode_gudang_asal": string, "kode_produk": string, "qty_dibutuhkan": number }`
  - Response:
    ```json
    {
      "perlu_mutasi": true,
      "kekurangan": 70,
      "kandidat": [
        {
          "kode_gudang": "GDG-BKS",
          "nama": "Gudang Timur Bekasi",
          "stok_tersedia": 600,
          "jarak_km": 14.74
        }
      ]
    }
    ```
- **`POST /api/mutasi/eksekusi`**
  - Request: `{ "kode_asal": string, "kode_tujuan": string, "kode_produk": string, "qty": number }`
  - Response: `{ "kode_asal": string, "kode_tujuan": string, "kode_produk": string, "qty": number, "status": "Selesai" }`

### D. Transaksi & Simulasi POS
- **`POST /api/transaksi/simulasi`** & **`POST /api/transaksi`**
  - Request:
    ```json
    {
      "id_pelanggan": "PLG-03",
      "kode_gudang": "GDG-JKT",
      "items": [{ "kode": "SNK-02", "qty": 120 }],
      "salesman": "Budi",
      "no_trx": null,
      "tanggal": null
    }
    ```
  - Response (`TransaksiOut`):
    ```json
    {
      "no_trx": "SIMULASI",
      "id_pelanggan": "PLG-03",
      "nama_pelanggan": "PT Distribusi Nusantara",
      "tipe_pelanggan": "Distributor",
      "salesman": "Budi",
      "tanggal": "2026-12-07",
      "jatuh_tempo": "2027-01-06",
      "status": "Belum Lunas",
      "subtotal": 1080000,
      "diskon_persen": 0.05,
      "nilai_diskon": 54000,
      "total": 1026000,
      "sisa_piutang": 1026000,
      "total_retur": 0,
      "peringatan_kredit": null,
      "detail": [
        {
          "kode": "SNK-02",
          "nama": "Kacang Atom Bawang 200g",
          "qty": 120,
          "qty_retur": 0,
          "harga_satuan": 9000,
          "harga_netto": 8550,
          "subtotal": 1026000
        }
      ]
    }
    ```

### E. Piutang, Retur & Komisi
- **`GET /api/piutang`**
  - Response: `Array<{ "no_trx": string, "nama_pelanggan": string, "sisa_piutang": number, "umur_hari": number, "hari_telat": number, "kategori": string }>`
- **`POST /api/piutang/{no_trx}/bayar`**
  - Request: `{ "jumlah_bayar": number }`
  - Response: `{ "no_trx": string, "status": string, "sisa_piutang": number }`
- **`POST /api/retur`**
  - Request: `{ "no_trx": string, "kode_gudang": string, "kode_produk": string, "qty_retur": number }`
  - Response: `{ "no_trx": string, "kode_produk": string, "qty_retur": number, "nilai_retur": number, "status": string, "sisa_piutang": number }`
- **`GET /api/komisi`**
  - Response: `{ "total_komisi": number, "rincian": Array<{ "salesman": string, "komisi": number }> }`

### F. Laporan & Live Test Runner
- **`GET /api/laporan/ringkasan`**
  - Response:
    ```json
    {
      "total_omzet": number,
      "total_piutang": number,
      "produk_terlaris": Array<{ "kode": string, "nama": string, "total_qty": number, "total_omzet": number }>,
      "analisis_margin": Array<{ "kode": string, "nama": string, "omzet": number, "modal": number, "margin_rp": number, "margin_persen": number }>,
      "penjualan_salesman": Array<{ "salesman": string, "total_penjualan": number }>
    }
    ```
- **`POST /api/system/run-tests`**
  - Response:
    ```json
    {
      "total": 6,
      "passed": 6,
      "failed": 0,
      "results": [
        { "fitur": "F1", "skenario": "Master Data & Validasi Input", "status": "PASS", "detail": "OK" }
      ]
    }
    ```

---

## 3. Spesifikasi Wajib Peta 3D MapLibre (`WarehouseMap3D.tsx`)
1. **Worker Vite (`setWorkerUrl`)**: Di Vite + TypeScript, wajib mengatur worker `maplibre-gl` agar tidak gagal bundling:
   ```ts
   import maplibregl from 'maplibre-gl';
   import workerUrl from 'maplibre-gl/dist/maplibre-gl-csp-worker?url';
   maplibregl.setWorkerUrl(workerUrl);
   ```
2. **Base Style & Kamera 3D**:
   - Style URL: `https://tiles.openfreemap.org/styles/liberty`
   - Center default: `[106.865, -6.28]` (Jabodetabek), `zoom: 10.5`, `pitch: 50`, `bearing: -15`.
3. **Layer Gedung 3D (`fill-extrusion`)**:
   - Tambahkan vector source `openmaptiles` dari `https://tiles.openfreemap.org/planet` (atau gunakan source vector OpenFreeMap yang tersedia) dengan layer `fill-extrusion` pada `source-layer: "building"` dan `fill-extrusion-height` berbasis properti tinggi bangunan.
4. **Pin Gudang Berkode Warna**:
   - Ambil data dari `GET /api/gudang/map-status`.
   - Render marker/pin dengan warna sesuai `status_warna` (`green`, `yellow`, `red`) dan popup rincian stok produk serta `reorder_point`.
5. **Garis Rute Jalan OSRM**:
   - Saat rute mutasi aktif (dari `kode_asal` ke `kode_tujuan`), fetch polyline GeoJSON dari:
     `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=full&geometries=geojson`
   - Gambar sebagai layer `line` di atas peta MapLibre.

---

## 4. Spesifikasi 7 Halaman UI
1. **Login + Quick Role Switcher**: Form login 2 portal (`INTERNAL` & `MITRA`) plus tombol *Quick Switcher* di sidebar untuk berpindah antara akun `admin` (`INTERNAL`) dan `distributor` (`MITRA`) saat demo.
2. **Command Center**: Ringkasan KPI (`total_omzet`, `total_piutang`, `total_komisi`), grafik Recharts untuk `produk_terlaris` dan `analisis_margin`, serta mini-map `WarehouseMap3D`.
3. **Smart POS Split-Screen**: Katalog produk di kiri, keranjang & kalkulator live di kanan (`POST /api/transaksi/simulasi`), *progress bar* target diskon volume (`100` & `500` unit), banner peringatan otomatis jika `peringatan_kredit !== null`, serta modal rekomendasi mutasi 3D (`POST /api/mutasi/rekomendasi` + `eksekusi`) jika stok gudang kurang.
4. **Peta 3D Multi-Gudang**: Tampilan penuh `WarehouseMap3D.tsx`, panel inspeksi stok per gudang, dan aksi mutasi stok antar gudang dengan visualisasi rute OSRM.
5. **Piutang, Retur & Komisi**: Tabel umur piutang (`GET /api/piutang`), modal pembayaran parsial/lunas (`POST /api/piutang/{no_trx}/bayar`), form retur penjualan (`POST /api/retur`), dan Leaderboard Komisi Salesman 2% (`GET /api/komisi`).
6. **System Verification (Live Test Runner)**: Halaman diagnostik dengan tombol eksekusi `POST /api/system/run-tests` yang menampilkan badge status `PASS`/`FAIL` untuk fitur F1–F6 secara real-time.
7. **Portal Mitra (B2B Self-Order)**: Tampilan khusus role `MITRA` (`id_pelanggan: "PLG-03"`) yang menampilkan katalog harga khusus level Distributor/Grosir, sisa batas kredit, keranjang self-order, riwayat tagihan/piutang, dan pengajuan retur.
