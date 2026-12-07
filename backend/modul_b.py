"""Core Engine Modul B: Stok multi-gudang, Haversine, mutasi, piutang, komisi, dan retur."""

import copy
from datetime import date
import math

RADIUS_BUMI_KM = 6371.0
TARIF_KOMISI = 0.02


def kurangi_stok(
    stok_gudang: dict, kode_gudang: str, kode_produk: str, qty: int
) -> dict:
    """Mengurangi stok produk di gudang tertentu dengan validasi anti-minus."""
    if qty <= 0:
        raise ValueError("Jumlah pengurangan stok harus lebih dari nol.")
    stok_baru = copy.deepcopy(stok_gudang)
    gudang_map = stok_baru.get(kode_gudang)
    if gudang_map is None or kode_produk not in gudang_map:
        raise ValueError(f"Stok tidak ditemukan untuk {kode_gudang}/{kode_produk}.")
    tersedia = int(gudang_map[kode_produk])
    if tersedia < qty:
        raise ValueError(
            f"Stok {kode_produk} di {kode_gudang} tidak cukup ({tersedia} < {qty})."
        )
    gudang_map[kode_produk] = tersedia - qty
    return stok_baru


def hitung_jarak_haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Menghitung jarak garis lurus antar dua koordinat bumi dalam kilometer."""
    rlat1, rlng1, rlat2, rlng2 = map(math.radians, [lat1, lng1, lat2, lng2])
    dlat = rlat2 - rlat1
    dlng = rlng2 - rlng1
    a = math.sin(dlat / 2) ** 2 + math.cos(rlat1) * math.cos(rlat2) * math.sin(dlng / 2) ** 2
    c = 2 * math.asin(math.sqrt(a))
    return round(RADIUS_BUMI_KM * c, 2)


def rekomendasi_mutasi(
    gudang_asal: dict,
    daftar_gudang: list,
    stok_gudang: dict,
    kode_produk: str,
    qty_dibutuhkan: int,
) -> dict:
    """Mencari rekomendasi gudang terdekat yang memiliki stok cukup untuk mutasi."""
    kode_asal = gudang_asal["kode"]
    stok_asal = int(stok_gudang.get(kode_asal, {}).get(kode_produk, 0))
    kekurangan = max(0, qty_dibutuhkan - stok_asal)
    if kekurangan == 0:
        return {"perlu_mutasi": False, "kekurangan": 0, "kandidat": []}
    kandidat = []
    for g in daftar_gudang:
        if g["kode"] == kode_asal:
            continue
        stok_g = int(stok_gudang.get(g["kode"], {}).get(kode_produk, 0))
        if stok_g >= kekurangan:
            jarak = hitung_jarak_haversine(
                gudang_asal["lat"], gudang_asal["lng"], g["lat"], g["lng"]
            )
            kandidat.append({
                "kode_gudang": g["kode"],
                "nama": g["nama"],
                "stok_tersedia": stok_g,
                "jarak_km": jarak,
            })
    kandidat.sort(key=lambda x: x["jarak_km"])
    return {"perlu_mutasi": True, "kekurangan": kekurangan, "kandidat": kandidat}


def eksekusi_mutasi(
    stok_gudang: dict, kode_asal: str, kode_tujuan: str, kode_produk: str, qty: int
) -> tuple:
    """Memindahkan stok produk dari gudang asal ke gudang tujuan secara aman."""
    if kode_asal == kode_tujuan:
        raise ValueError("Gudang asal dan gudang tujuan tidak boleh sama.")
    stok_baru = kurangi_stok(stok_gudang, kode_asal, kode_produk, qty)
    stok_baru.setdefault(kode_tujuan, {})
    stok_baru[kode_tujuan][kode_produk] = int(
        stok_baru[kode_tujuan].get(kode_produk, 0)
    ) + qty
    catatan = {
        "kode_asal": kode_asal,
        "kode_tujuan": kode_tujuan,
        "kode_produk": kode_produk,
        "qty": qty,
        "status": "Selesai",
    }
    return stok_baru, catatan


def catat_bayar(transaksi: dict, jumlah_bayar: float) -> dict:
    """Mencatat pembayaran parsial atau lunas pada transaksi piutang."""
    if jumlah_bayar <= 0:
        raise ValueError("Jumlah pembayaran harus lebih dari nol.")
    if transaksi["status"] == "Lunas":
        raise ValueError("Transaksi sudah berstatus Lunas.")
    sisa = float(transaksi["sisa_piutang"])
    if jumlah_bayar > sisa:
        raise ValueError(f"Pembayaran melebihi sisa piutang ({jumlah_bayar} > {sisa}).")
    trx_baru = copy.deepcopy(transaksi)
    sisa_baru = round(sisa - jumlah_bayar, 2)
    trx_baru["sisa_piutang"] = sisa_baru
    trx_baru["status"] = "Lunas" if sisa_baru <= 0 else "Belum Lunas"
    return trx_baru


def komisi(daftar_transaksi: list, salesman: str | None = None) -> float | dict:
    """Menghitung komisi salesman sebesar 2% khusus dari transaksi berstatus Lunas."""
    rekap = {}
    for trx in daftar_transaksi:
        if trx.get("status") != "Lunas":
            continue
        nama = trx.get("nama_sales") or trx.get("salesman", "Admin")
        if nama == "PORTAL_MITRA":
            continue
        nilai = round(float(trx["total"]) * TARIF_KOMISI, 2)
        rekap[nama] = round(rekap.get(nama, 0.0) + nilai, 2)
    if salesman is not None:
        return rekap.get(salesman, 0.0)
    return rekap


def _kategori_umur(umur_hari: int) -> str:
    """Mengelompokkan umur piutang ke dalam kategori hari standar."""
    if umur_hari <= 30:
        return "0-30 hari"
    if umur_hari <= 60:
        return "31-60 hari"
    return ">60 hari"


def daftar_umur_piutang(
    daftar_transaksi: list, tanggal_acuan: str | None = None
) -> list:
    """Menghasilkan daftar piutang belum lunas beserta umur dan keterlambatan hari."""
    acuan = date.fromisoformat(tanggal_acuan) if tanggal_acuan else date.today()
    hasil = []
    for trx in daftar_transaksi:
        if trx["status"] == "Lunas" or float(trx["sisa_piutang"]) <= 0:
            continue
        tgl_trx = date.fromisoformat(trx["tanggal"])
        tgl_tempo = date.fromisoformat(trx["jatuh_tempo"])
        umur = max(0, (acuan - tgl_trx).days)
        telat = max(0, (acuan - tgl_tempo).days)
        hasil.append({
            "no_trx": trx["no_trx"],
            "id_pelanggan": trx.get("id_pelanggan", ""),
            "nama_pelanggan": trx["nama_pelanggan"],
            "sisa_piutang": trx["sisa_piutang"],
            "umur_hari": umur,
            "hari_telat": telat,
            "kategori": _kategori_umur(umur),
        })
    return sorted(hasil, key=lambda x: x["umur_hari"], reverse=True)


def proses_retur(
    transaksi: dict,
    stok_gudang: dict,
    kode_gudang: str,
    kode_produk: str,
    qty_retur: int,
) -> tuple:
    """Memproses retur penjualan dengan mengembalikan stok gudang dan memotong tagihan."""
    if qty_retur <= 0:
        raise ValueError("Jumlah retur harus lebih dari nol.")
    trx_baru = copy.deepcopy(transaksi)
    target = next((i for i in trx_baru["detail"] if i["kode"] == kode_produk), None)
    if target is None:
        raise ValueError(f"Produk {kode_produk} tidak ditemukan dalam transaksi.")
    sisa_bisa_retur = target["qty"] - target.get("qty_retur", 0)
    if qty_retur > sisa_bisa_retur:
        raise ValueError(f"Retur melebihi jumlah beli ({qty_retur} > {sisa_bisa_retur}).")
    nilai_retur = round(qty_retur * target["harga_netto"], 2)
    target["qty_retur"] = target.get("qty_retur", 0) + qty_retur
    target["subtotal"] = round((target["qty"] - target["qty_retur"]) * target["harga_netto"], 2)
    trx_baru["total_retur"] = round(trx_baru.get("total_retur", 0.0) + nilai_retur, 2)
    trx_baru["total"] = round(max(0.0, trx_baru["total"] - nilai_retur), 2)
    trx_baru["sisa_piutang"] = round(max(0.0, trx_baru["sisa_piutang"] - nilai_retur), 2)
    if trx_baru["sisa_piutang"] == 0 and trx_baru["status"] != "Lunas":
        trx_baru["status"] = "Lunas"
    stok_baru = copy.deepcopy(stok_gudang)
    stok_baru.setdefault(kode_gudang, {})
    stok_baru[kode_gudang][kode_produk] = int(stok_baru[kode_gudang].get(kode_produk, 0)) + qty_retur
    info = {"kode_produk": kode_produk, "qty_retur": qty_retur, "nilai_retur": nilai_retur}
    return trx_baru, stok_baru, info
