"""Seeder idempoten data awal PT Sumber Rejeki ke database (Neon Postgres / SQLite)."""

from datetime import date, timedelta
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

from database import Base, SessionLocal, engine
from models import (
    DetailTransaksi,
    Gudang,
    MutasiStok,
    Pelanggan,
    Produk,
    StokGudang,
    Transaksi,
    User,
)


def seed_all() -> dict:
    """Mengisi seluruh 8 tabel master dan contoh transaksi secara idempoten."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        gudang_list = [
            Gudang(kode="GDG-JKT", nama="Gudang Pusat Jakarta", lat=-6.2088, lng=106.8456),
            Gudang(kode="GDG-BKS", nama="Gudang Timur Bekasi", lat=-6.2383, lng=106.9756),
            Gudang(kode="GDG-BGR", nama="Gudang Selatan Bogor", lat=-6.5971, lng=106.8060),
        ]
        for g in gudang_list:
            db.merge(g)

        produk_list = [
            Produk(kode="SNK-01", nama="Keripik Singkong Balado 250g", harga_modal=8000, harga_ritel=12000, reorder_point=50),
            Produk(kode="SNK-02", nama="Kacang Atom Bawang 200g", harga_modal=6000, harga_ritel=10000, reorder_point=40),
            Produk(kode="SNK-03", nama="Wafer Cokelat Premium 200g", harga_modal=11000, harga_ritel=15000, reorder_point=30),
            Produk(kode="SNK-04", nama="Biskuit Kelapa Renyah 300g", harga_modal=9500, harga_ritel=14000, reorder_point=35),
            Produk(kode="SNK-05", nama="Makaroni Pedas Gurih 150g", harga_modal=5000, harga_ritel=8500, reorder_point=60),
            Produk(kode="SNK-06", nama="Emping Melinjo Manis 200g", harga_modal=13000, harga_ritel=18000, reorder_point=25),
        ]
        for p in produk_list:
            db.merge(p)

        pelanggan_list = [
            Pelanggan(id="PLG-01", nama="Warung Maju Jaya", tipe="Ritel", batas_kredit=0, lat=-6.2146, lng=106.8451),
            Pelanggan(id="PLG-02", nama="Toko Grosir Berkah", tipe="Grosir", batas_kredit=5000000, lat=-6.2349, lng=106.9896),
            Pelanggan(id="PLG-03", nama="PT Distribusi Nusantara", tipe="Distributor", batas_kredit=15000000, lat=-6.5950, lng=106.8166),
            Pelanggan(id="PLG-04", nama="Minimarket Harapan", tipe="Grosir", batas_kredit=7500000, lat=-6.1751, lng=106.8650),
            Pelanggan(id="PLG-05", nama="CV Pangan Sejahtera", tipe="Distributor", batas_kredit=20000000, lat=-6.2615, lng=106.8106),
        ]
        for plg in pelanggan_list:
            db.merge(plg)
        db.flush()

        stok_awal = [
            ("GDG-JKT", "SNK-01", 35), ("GDG-JKT", "SNK-02", 120), ("GDG-JKT", "SNK-03", 20),
            ("GDG-JKT", "SNK-04", 80), ("GDG-JKT", "SNK-05", 45), ("GDG-JKT", "SNK-06", 60),
            ("GDG-BKS", "SNK-01", 600), ("GDG-BKS", "SNK-02", 300), ("GDG-BKS", "SNK-03", 150),
            ("GDG-BKS", "SNK-04", 220), ("GDG-BKS", "SNK-05", 400), ("GDG-BKS", "SNK-06", 180),
            ("GDG-BGR", "SNK-01", 200), ("GDG-BGR", "SNK-02", 50), ("GDG-BGR", "SNK-03", 80),
            ("GDG-BGR", "SNK-04", 95), ("GDG-BGR", "SNK-05", 130), ("GDG-BGR", "SNK-06", 40),
        ]
        for kg, kp, qty in stok_awal:
            existing = db.query(StokGudang).filter_by(kode_gudang=kg, kode_produk=kp).first()
            if existing is None:
                db.add(StokGudang(kode_gudang=kg, kode_produk=kp, qty=qty))

        users = [
            {"username": "admin", "password": "123", "nama": "Admin Sumber Rejeki", "role": "INTERNAL", "id_pelanggan": None},
            {"username": "distributor", "password": "123", "nama": "PT Distribusi Nusantara", "role": "MITRA", "id_pelanggan": "PLG-03"},
        ]
        for u in users:
            if db.query(User).filter_by(username=u["username"]).first() is None:
                db.add(User(**u))

        if db.query(Transaksi).count() == 0:
            tgl_lalu = date.today() - timedelta(days=10)
            trx1 = Transaksi(
                no_trx="TRX-SEED-001", id_pelanggan="PLG-01", salesman="Budi",
                tanggal=tgl_lalu, jatuh_tempo=tgl_lalu, status="Lunas",
                subtotal=240000, diskon_persen=0.0, nilai_diskon=0.0,
                total=240000, sisa_piutang=0.0, total_retur=0.0, peringatan_kredit=None,
            )
            trx2 = Transaksi(
                no_trx="TRX-SEED-002", id_pelanggan="PLG-03", salesman="Sari",
                tanggal=tgl_lalu, jatuh_tempo=tgl_lalu + timedelta(days=30), status="Belum Lunas",
                subtotal=900000, diskon_persen=0.05, nilai_diskon=45000,
                total=855000, sisa_piutang=855000, total_retur=0.0, peringatan_kredit=None,
            )
            db.add_all([trx1, trx2])
            db.flush()
            db.add_all([
                DetailTransaksi(no_trx="TRX-SEED-001", kode_produk="SNK-01", qty=20, qty_retur=0, harga_satuan=12000, harga_netto=12000, subtotal=240000),
                DetailTransaksi(no_trx="TRX-SEED-002", kode_produk="SNK-02", qty=100, qty_retur=0, harga_satuan=9000, harga_netto=8550, subtotal=855000),
            ])

        if db.query(MutasiStok).count() == 0:
            db.add(MutasiStok(kode_asal="GDG-BKS", kode_tujuan="GDG-JKT", kode_produk="SNK-01", qty=50, status="Selesai", tanggal=date.today()))

        db.commit()

        counts = {
            "users": db.query(User).count(),
            "gudang": db.query(Gudang).count(),
            "produk": db.query(Produk).count(),
            "stok_gudang": db.query(StokGudang).count(),
            "pelanggan": db.query(Pelanggan).count(),
            "transaksi": db.query(Transaksi).count(),
            "detail_transaksi": db.query(DetailTransaksi).count(),
            "mutasi_stok": db.query(MutasiStok).count(),
        }
        return counts
    finally:
        db.close()


if __name__ == "__main__":
    hasil = seed_all()
    print("=== Ringkasan Jumlah Baris 8 Tabel ===")
    for tabel, jumlah in hasil.items():
        print(f"- {tabel}: {jumlah} baris")
