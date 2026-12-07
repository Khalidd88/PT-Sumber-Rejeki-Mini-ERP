"""Pengujian API FastAPI terisolasi menggunakan SQLite sementara dan dependency_overrides."""

import os
from pathlib import Path
import sys
import tempfile

# Pastikan import api tidak menyentuh Neon Postgres saat pytest berjalan
_TMP_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TMP_DB.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB.name}"

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from api import app
from database import Base, get_db
from models import Gudang, Pelanggan, Produk, StokGudang, User

SQLALCHEMY_TEST_URL = f"sqlite:///{_TMP_DB.name}"
test_engine = create_engine(SQLALCHEMY_TEST_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    """Menyediakan sesi database SQLite sementara untuk pengujian API."""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


@pytest.fixture(autouse=True)
def setup_fresh_db():
    """Membuat ulang skema dan mengisi data uji segar sebelum setiap tes."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        db.add_all([
            Gudang(kode="GDG-JKT", nama="Gudang Pusat Jakarta", lat=-6.2088, lng=106.8456),
            Gudang(kode="GDG-BKS", nama="Gudang Timur Bekasi", lat=-6.2383, lng=106.9756),
            Gudang(kode="GDG-BGR", nama="Gudang Selatan Bogor", lat=-6.5971, lng=106.8060),
            Produk(kode="SNK-01", nama="Keripik Singkong", harga_modal=8000, harga_ritel=12000, reorder_point=50),
            Produk(kode="SNK-02", nama="Kacang Atom", harga_modal=6000, harga_ritel=10000, reorder_point=40),
            Pelanggan(id="PLG-01", nama="Warung Maju", tipe="Ritel", batas_kredit=0, lat=-6.21, lng=106.85),
            Pelanggan(id="PLG-03", nama="PT Distribusi Nusantara", tipe="Distributor", batas_kredit=1500000, lat=-6.59, lng=106.81),
            User(username="admin", password="123", nama="Admin Sumber Rejeki", role="INTERNAL", id_pelanggan=None),
            User(username="distributor", password="123", nama="PT Distribusi Nusantara", role="MITRA", id_pelanggan="PLG-03"),
        ])
        db.flush()
        db.add_all([
            StokGudang(kode_gudang="GDG-JKT", kode_produk="SNK-01", qty=30),
            StokGudang(kode_gudang="GDG-JKT", kode_produk="SNK-02", qty=200),
            StokGudang(kode_gudang="GDG-BKS", kode_produk="SNK-01", qty=500),
            StokGudang(kode_gudang="GDG-BKS", kode_produk="SNK-02", qty=300),
            StokGudang(kode_gudang="GDG-BGR", kode_produk="SNK-01", qty=150),
            StokGudang(kode_gudang="GDG-BGR", kode_produk="SNK-02", qty=100),
        ])
        db.commit()
    finally:
        db.close()
    yield


def test_login_admin_dan_distributor():
    """Menguji login portal internal, portal mitra, dan penolakan kredensial salah."""
    r1 = client.post("/api/auth/login", json={"username": "admin", "password": "123"})
    assert r1.status_code == 200
    assert r1.json()["role"] == "INTERNAL"

    r2 = client.post("/api/auth/login", json={"username": "distributor", "password": "123"})
    assert r2.status_code == 200
    assert r2.json()["role"] == "MITRA" and r2.json()["id_pelanggan"] == "PLG-03"

    r3 = client.post("/api/auth/login", json={"username": "admin", "password": "salah"})
    assert r3.status_code == 401


def test_master_data_dan_gudang_map_status():
    """Menguji endpoint daftar produk, pelanggan, dan status peta 3D gudang."""
    assert len(client.get("/api/produk").json()) == 2
    assert len(client.get("/api/pelanggan").json()) == 2
    res_map = client.get("/api/gudang/map-status")
    assert res_map.status_code == 200
    data_map = res_map.json()
    assert len(data_map) == 3
    jkt = next(g for g in data_map if g["kode"] == "GDG-JKT")
    assert jkt["status_warna"] == "yellow"  # SNK-01 (30 <= reorder_point 50)


def test_simulasi_harga_bertingkat_dan_batas_kredit():
    """Menguji simulasi 120 unit Distributor = 1.026.000 dan peringatan batas kredit."""
    res_ok = client.post(
        "/api/transaksi/simulasi",
        json={"id_pelanggan": "PLG-03", "items": [{"kode": "SNK-02", "qty": 120}]},
    )
    assert res_ok.status_code == 200
    assert res_ok.json()["total"] == 1026000.0
    assert res_ok.json()["peringatan_kredit"] is None

    res_over = client.post(
        "/api/transaksi/simulasi",
        json={"id_pelanggan": "PLG-03", "items": [{"kode": "SNK-02", "qty": 200}]},
    )
    assert res_over.status_code == 200
    assert res_over.json()["peringatan_kredit"] is not None


def test_rekomendasi_dan_eksekusi_mutasi_haversine():
    """Menguji rekomendasi mutasi Haversine saat stok kurang dan eksekusi mutasi."""
    rek = client.post(
        "/api/mutasi/rekomendasi",
        json={"kode_gudang_asal": "GDG-JKT", "kode_produk": "SNK-01", "qty_dibutuhkan": 100},
    )
    assert rek.status_code == 200
    body = rek.json()
    assert body["perlu_mutasi"] is True and body["kekurangan"] == 70
    assert body["kandidat"][0]["kode_gudang"] == "GDG-BKS"

    eks = client.post(
        "/api/mutasi/eksekusi",
        json={"kode_asal": "GDG-BKS", "kode_tujuan": "GDG-JKT", "kode_produk": "SNK-01", "qty": 70},
    )
    assert eks.status_code == 200
    assert eks.json()["status"] == "Selesai"

    map_after = client.get("/api/gudang/map-status").json()
    jkt_snk01 = next(
        s["qty"] for g in map_after if g["kode"] == "GDG-JKT" for s in g["stok_produk"] if s["kode_produk"] == "SNK-01"
    )
    assert jkt_snk01 == 100


def test_siklus_transaksi_bayar_parsial_lunas_dan_komisi():
    """Menguji buat transaksi kredit -> bayar parsial -> lunas -> komisi 2% naik."""
    trx = client.post(
        "/api/transaksi",
        json={
            "no_trx": "TRX-API-01",
            "id_pelanggan": "PLG-03",
            "kode_gudang": "GDG-JKT",
            "items": [{"kode": "SNK-02", "qty": 120}],
            "salesman": "Budi",
        },
    )
    assert trx.status_code == 200
    assert trx.json()["status"] == "Belum Lunas" and trx.json()["total"] == 1026000.0
    assert client.get("/api/komisi").json()["total_komisi"] == 0.0

    bayar1 = client.post("/api/piutang/TRX-API-01/bayar", json={"jumlah_bayar": 500000.0})
    assert bayar1.status_code == 200
    assert bayar1.json()["status"] == "Belum Lunas" and bayar1.json()["sisa_piutang"] == 526000.0

    bayar2 = client.post("/api/piutang/TRX-API-01/bayar", json={"jumlah_bayar": 526000.0})
    assert bayar2.status_code == 200
    assert bayar2.json()["status"] == "Lunas" and bayar2.json()["sisa_piutang"] == 0.0

    komisi_res = client.get("/api/komisi").json()
    assert komisi_res["total_komisi"] == round(1026000.0 * 0.02, 2)


def test_retur_penjualan_dan_system_run_tests():
    """Menguji retur penjualan mengembalikan stok dan endpoint Live Test Runner."""
    client.post(
        "/api/transaksi",
        json={
            "no_trx": "TRX-API-02",
            "id_pelanggan": "PLG-03",
            "kode_gudang": "GDG-JKT",
            "items": [{"kode": "SNK-02", "qty": 100}],
            "salesman": "Sari",
        },
    )
    ret = client.post(
        "/api/retur",
        json={"no_trx": "TRX-API-02", "kode_gudang": "GDG-JKT", "kode_produk": "SNK-02", "qty_retur": 10},
    )
    assert ret.status_code == 200
    assert ret.json()["nilai_retur"] == 85500.0

    lap = client.get("/api/laporan/ringkasan")
    assert lap.status_code == 200
    assert lap.json()["total_omzet"] > 0

    run_tests = client.post("/api/system/run-tests")
    assert run_tests.status_code == 200
    body = run_tests.json()
    assert body["total"] == 6 and body["passed"] == 6 and body["failed"] == 0


def test_detail_transaksi_id_pelanggan_piutang_dan_portal_mitra_komisi():
    """Menguji GET /api/transaksi/{no_trx}, id_pelanggan pada piutang, dan pengecualian komisi PORTAL_MITRA."""
    trx = client.post(
        "/api/transaksi",
        json={
            "no_trx": "TRX-MITRA-01",
            "id_pelanggan": "PLG-03",
            "kode_gudang": "GDG-JKT",
            "items": [{"kode": "SNK-02", "qty": 10}],
            "nama_sales": "PORTAL_MITRA",
        },
    )
    assert trx.status_code == 200

    piutang = client.get("/api/piutang").json()
    target = next(p for p in piutang if p["no_trx"] == "TRX-MITRA-01")
    assert target["id_pelanggan"] == "PLG-03"

    det = client.get("/api/transaksi/TRX-MITRA-01")
    assert det.status_code == 200
    det_body = det.json()
    assert det_body["tipe_pelanggan"] == "Distributor"
    assert det_body["kode_gudang"] == "GDG-JKT"
    assert len(det_body["items"]) == 1 and det_body["items"][0]["kode_produk"] == "SNK-02"

    # Lunasi transaksi PORTAL_MITRA -> komisi karyawan harus tetap 0
    bayar = client.post("/api/piutang/TRX-MITRA-01/bayar", json={"jumlah_bayar": det_body["sisa_piutang"]})
    assert bayar.status_code == 200 and bayar.json()["status"] == "Lunas"
    kom = client.get("/api/komisi").json()
    assert kom["total_komisi"] == 0.0
    assert all(r["salesman"] != "PORTAL_MITRA" for r in kom["rincian"])
