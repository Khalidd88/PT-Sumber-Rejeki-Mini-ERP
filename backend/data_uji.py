"""Data awal dan skenario pengujian otomatis (F1-F6) untuk Core Engine."""

from modul_a import (
    analisis_margin,
    buat_transaksi,
    cek_batas_kredit,
    harga_untuk,
    hitung_diskon_volume,
    laporan_produk_terlaris,
)
from modul_b import (
    catat_bayar,
    daftar_umur_piutang,
    eksekusi_mutasi,
    hitung_jarak_haversine,
    komisi,
    kurangi_stok,
    proses_retur,
    rekomendasi_mutasi,
)


def buat_data_awal() -> dict:
    """Menyediakan salinan baru data awal produk, gudang, stok, dan pelanggan."""
    produk_map = {
        "SNK-01": {"kode": "SNK-01", "nama": "Keripik Singkong Balado", "harga_modal": 8000.0, "harga_ritel": 12000.0, "reorder_point": 50},
        "SNK-02": {"kode": "SNK-02", "nama": "Kacang Atom Bawang", "harga_modal": 6000.0, "harga_ritel": 10000.0, "reorder_point": 40},
        "SNK-03": {"kode": "SNK-03", "nama": "Wafer Cokelat 200g", "harga_modal": 11000.0, "harga_ritel": 15000.0, "reorder_point": 30},
    }
    daftar_gudang = [
        {"kode": "GDG-JKT", "nama": "Gudang Jakarta", "lat": -6.2088, "lng": 106.8456},
        {"kode": "GDG-BKS", "nama": "Gudang Bekasi", "lat": -6.2383, "lng": 106.9756},
        {"kode": "GDG-BGR", "nama": "Gudang Bogor", "lat": -6.5971, "lng": 106.8060},
    ]
    stok_gudang = {
        "GDG-JKT": {"SNK-01": 40, "SNK-02": 120, "SNK-03": 20},
        "GDG-BKS": {"SNK-01": 600, "SNK-02": 300, "SNK-03": 150},
        "GDG-BGR": {"SNK-01": 200, "SNK-02": 50, "SNK-03": 80},
    }
    pelanggan_map = {
        "PLG-01": {"id": "PLG-01", "nama": "Warung Maju", "tipe": "Ritel", "batas_kredit": 0.0, "lat": -6.21, "lng": 106.85},
        "PLG-02": {"id": "PLG-02", "nama": "Toko Grosir Berkah", "tipe": "Grosir", "batas_kredit": 5000000.0, "lat": -6.23, "lng": 106.90},
        "PLG-03": {"id": "PLG-03", "nama": "PT Distribusi Nusantara", "tipe": "Distributor", "batas_kredit": 10000000.0, "lat": -6.59, "lng": 106.81},
    }
    return {"produk": produk_map, "gudang": daftar_gudang, "stok": stok_gudang, "pelanggan": pelanggan_map}


def _uji_f1_master_data() -> None:
    """Menguji kelengkapan atribut master data dan penolakan input tidak valid."""
    data = buat_data_awal()
    assert {"kode", "nama", "harga_modal", "harga_ritel", "reorder_point"} <= set(data["produk"]["SNK-01"].keys())
    assert len(data["gudang"]) == 3 and "lat" in data["gudang"][0] and "lng" in data["gudang"][0]
    gagal = False
    try:
        harga_untuk({"harga_ritel": -5000}, "Ritel")
    except ValueError:
        gagal = True
    assert gagal, "Harga ritel negatif harus ditolak"


def _uji_f2_harga_diskon_kredit() -> None:
    """Menguji harga bertingkat, diskon volume, dan peringatan batas kredit."""
    data = buat_data_awal()
    p = data["produk"]["SNK-02"]
    assert harga_untuk(p, "Ritel") == 10000.0
    assert harga_untuk(p, "Grosir") == 9500.0
    assert harga_untuk(p, "Distributor") == 9000.0
    assert hitung_diskon_volume(99) == 0.0
    assert hitung_diskon_volume(100) == 0.05
    assert hitung_diskon_volume(499) == 0.05
    assert hitung_diskon_volume(500) == 0.08
    kredit_over = cek_batas_kredit(data["pelanggan"]["PLG-02"], 4500000.0, 1000000.0)
    assert kredit_over["melewati"] is True and kredit_over["peringatan"] is not None
    kredit_ritel = cek_batas_kredit(data["pelanggan"]["PLG-01"], 0.0, 500000.0)
    assert kredit_ritel["melewati"] is False


def _uji_f3_stok_haversine_mutasi() -> None:
    """Menguji validasi stok anti-minus, jarak Haversine, rekomendasi, dan eksekusi mutasi."""
    data = buat_data_awal()
    stok_baru = kurangi_stok(data["stok"], "GDG-JKT", "SNK-01", 10)
    assert stok_baru["GDG-JKT"]["SNK-01"] == 30 and data["stok"]["GDG-JKT"]["SNK-01"] == 40
    gagal_minus = False
    try:
        kurangi_stok(data["stok"], "GDG-JKT", "SNK-01", 999)
    except ValueError:
        gagal_minus = True
    assert gagal_minus, "Pengurangan stok melebihi saldo harus gagal"
    rek = rekomendasi_mutasi(data["gudang"][0], data["gudang"], data["stok"], "SNK-01", 100)
    assert rek["perlu_mutasi"] is True and rek["kekurangan"] == 60
    assert rek["kandidat"][0]["kode_gudang"] == "GDG-BKS"
    assert hitung_jarak_haversine(-6.2088, 106.8456, -6.2383, 106.9756) < 20.0
    stok_mutasi, catatan = eksekusi_mutasi(data["stok"], "GDG-BKS", "GDG-JKT", "SNK-01", 60)
    assert stok_mutasi["GDG-BKS"]["SNK-01"] == 540 and stok_mutasi["GDG-JKT"]["SNK-01"] == 100
    assert catatan["status"] == "Selesai"


def _uji_f4_piutang_bayar_retur() -> None:
    """Menguji termin piutang, pembayaran parsial hingga lunas, umur piutang, dan retur."""
    data = buat_data_awal()
    trx_ritel = buat_transaksi("TRX-01", data["pelanggan"]["PLG-01"], [{"kode": "SNK-01", "qty": 10}], data["produk"], tanggal="2026-11-01")
    assert trx_ritel["status"] == "Lunas" and trx_ritel["sisa_piutang"] == 0.0
    trx_dist = buat_transaksi("TRX-02", data["pelanggan"]["PLG-03"], [{"kode": "SNK-02", "qty": 100}], data["produk"], salesman="Budi", tanggal="2026-11-01")
    assert trx_dist["status"] == "Belum Lunas" and trx_dist["total"] == 855000.0
    umur = daftar_umur_piutang([trx_dist], tanggal_acuan="2026-12-06")
    assert len(umur) == 1 and umur[0]["umur_hari"] == 35 and umur[0]["hari_telat"] == 5
    trx_parsial = catat_bayar(trx_dist, 400000.0)
    assert trx_parsial["status"] == "Belum Lunas" and trx_parsial["sisa_piutang"] == 455000.0
    trx_retur, stok_retur, info = proses_retur(trx_parsial, data["stok"], "GDG-JKT", "SNK-02", 10)
    assert stok_retur["GDG-JKT"]["SNK-02"] == 130 and info["nilai_retur"] == 85500.0
    gagal_retur = False
    try:
        proses_retur(trx_retur, stok_retur, "GDG-JKT", "SNK-02", 500)
    except ValueError:
        gagal_retur = True
    assert gagal_retur, "Retur melebihi jumlah beli harus ditolak"


def _uji_f5_komisi_salesman() -> None:
    """Menguji perhitungan komisi 2% hanya untuk transaksi berstatus Lunas."""
    data = buat_data_awal()
    trx_lunas = buat_transaksi("TRX-11", data["pelanggan"]["PLG-01"], [{"kode": "SNK-02", "qty": 10}], data["produk"], salesman="Sari")
    trx_kredit = buat_transaksi("TRX-12", data["pelanggan"]["PLG-02"], [{"kode": "SNK-02", "qty": 100}], data["produk"], salesman="Sari")
    assert komisi([trx_lunas, trx_kredit], "Sari") == round(trx_lunas["total"] * 0.02, 2)
    trx_dilunasi = catat_bayar(trx_kredit, trx_kredit["sisa_piutang"])
    total_komisi = round((trx_lunas["total"] + trx_dilunasi["total"]) * 0.02, 2)
    assert komisi([trx_lunas, trx_dilunasi], "Sari") == total_komisi


def _uji_f6_laporan_dan_margin() -> None:
    """Menguji laporan produk terlaris dan analisis margin keuntungan per produk."""
    data = buat_data_awal()
    trx1 = buat_transaksi("TRX-21", data["pelanggan"]["PLG-01"], [{"kode": "SNK-01", "qty": 20}, {"kode": "SNK-02", "qty": 50}], data["produk"])
    terlaris = laporan_produk_terlaris([trx1], data["produk"])
    assert terlaris[0]["kode"] == "SNK-02" and terlaris[0]["total_qty"] == 50
    margin = analisis_margin([trx1], data["produk"])
    snk02 = next(m for m in margin if m["kode"] == "SNK-02")
    assert snk02["omzet"] == 500000.0 and snk02["modal"] == 300000.0 and snk02["margin_rp"] == 200000.0


def jalankan_semua_uji() -> list:
    """Menjalankan seluruh skenario pengujian F1-F6 dan mengembalikan daftar hasilnya."""
    daftar_uji = [
        ("F1", "Master Data & Validasi Input", _uji_f1_master_data),
        ("F2", "Harga Bertingkat, Diskon Volume & Batas Kredit", _uji_f2_harga_diskon_kredit),
        ("F3", "Stok Anti-Minus, Haversine & Mutasi Gudang", _uji_f3_stok_haversine_mutasi),
        ("F4", "Piutang, Cicilan, Umur Piutang & Retur", _uji_f4_piutang_bayar_retur),
        ("F5", "Komisi Salesman 2% Transaksi Lunas", _uji_f5_komisi_salesman),
        ("F6", "Laporan Produk Terlaris & Analisis Margin", _uji_f6_laporan_dan_margin),
    ]
    hasil = []
    for fitur, skenario, fn in daftar_uji:
        try:
            fn()
            hasil.append({"fitur": fitur, "skenario": skenario, "status": "PASS", "detail": "OK"})
        except Exception as exc:
            hasil.append({"fitur": fitur, "skenario": skenario, "status": "FAIL", "detail": str(exc)})
    return hasil


if __name__ == "__main__":
    laporan = jalankan_semua_uji()
    for baris in laporan:
        print(f"[{baris['status']}] {baris['fitur']} - {baris['skenario']}: {baris['detail']}")
    gagal = [b for b in laporan if b["status"] != "PASS"]
    if gagal:
        raise SystemExit(1)
    print(f"SEMUA UJI LOLOS ({len(laporan)}/{len(laporan)} PASS)")
