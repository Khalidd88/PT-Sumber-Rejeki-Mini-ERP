"""Core Engine Modul A: Harga bertingkat, diskon, kredit, transaksi, dan laporan."""

from datetime import date, timedelta

TARIF_LEVEL = {"ritel": 1.0, "grosir": 0.95, "distributor": 0.90}


def harga_untuk(produk: dict, tipe_pelanggan: str) -> float:
    """Menghitung harga satuan produk berdasarkan level tipe pelanggan."""
    kunci = tipe_pelanggan.strip().lower()
    if kunci not in TARIF_LEVEL:
        raise ValueError(f"Tipe pelanggan tidak valid: {tipe_pelanggan}")
    harga_ritel = float(produk["harga_ritel"])
    if harga_ritel < 0:
        raise ValueError("Harga ritel tidak boleh negatif.")
    return round(harga_ritel * TARIF_LEVEL[kunci], 2)


def hitung_diskon_volume(total_unit: int) -> float:
    """Menentukan persentase diskon volume berdasarkan total unit pembelian."""
    if total_unit < 0:
        raise ValueError("Total unit tidak boleh negatif.")
    if total_unit >= 500:
        return 0.08
    if total_unit >= 100:
        return 0.05
    return 0.0


def cek_batas_kredit(
    pelanggan: dict, piutang_berjalan: float, nilai_transaksi_baru: float
) -> dict:
    """Memeriksa apakah transaksi baru melewati batas kredit pelanggan."""
    tipe = pelanggan["tipe"].strip().lower()
    if tipe == "ritel":
        return {
            "melewati": False,
            "sisa_kredit": 0.0,
            "total_piutang": 0.0,
            "batas_kredit": 0.0,
            "peringatan": None,
        }
    batas = float(pelanggan.get("batas_kredit", 0.0))
    total_piutang = round(piutang_berjalan + nilai_transaksi_baru, 2)
    melewati = total_piutang > batas
    sisa = round(batas - total_piutang, 2)
    pesan = f"Melewati batas kredit Rp{batas:,.0f}" if melewati else None
    return {
        "melewati": melewati,
        "sisa_kredit": sisa,
        "total_piutang": total_piutang,
        "batas_kredit": batas,
        "peringatan": pesan,
    }


def _hitung_detail_item(
    items: list, produk_map: dict, tipe: str, diskon: float
) -> tuple:
    """Menghitung rincian item transaksi dan subtotal sebelum diskon."""
    if not items:
        raise ValueError("Daftar item transaksi tidak boleh kosong.")
    detail = []
    subtotal = 0.0
    for item in items:
        kode = item.get("kode") or item.get("kode_produk")
        qty = int(item["qty"])
        if qty <= 0 or kode not in produk_map:
            raise ValueError(f"Item tidak valid atau produk tidak ditemukan: {kode}")
        harga_satuan = harga_untuk(produk_map[kode], tipe)
        jumlah_kotor = round(harga_satuan * qty, 2)
        harga_netto = round(harga_satuan * (1.0 - diskon), 2)
        subtotal = round(subtotal + jumlah_kotor, 2)
        detail.append({
            "kode": kode,
            "nama": produk_map[kode]["nama"],
            "qty": qty,
            "qty_retur": 0,
            "harga_satuan": harga_satuan,
            "harga_netto": harga_netto,
            "subtotal": round(harga_netto * qty, 2),
        })
    return detail, subtotal


def buat_transaksi(
    no_trx: str, pelanggan: dict, items: list, produk_map: dict,
    piutang_berjalan: float = 0.0, salesman: str = "Admin", tanggal: str | None = None,
) -> dict:
    """Membuat catatan transaksi penjualan lengkap dengan diskon, termin, dan cek kredit."""
    tgl_trx = date.fromisoformat(tanggal) if tanggal else date.today()
    diskon = hitung_diskon_volume(sum(int(i["qty"]) for i in items))
    detail, subtotal = _hitung_detail_item(items, produk_map, pelanggan["tipe"], diskon)
    nilai_diskon = round(subtotal * diskon, 2)
    total = round(subtotal - nilai_diskon, 2)
    kredit_info = cek_batas_kredit(pelanggan, piutang_berjalan, total)
    is_ritel = pelanggan["tipe"].strip().lower() == "ritel"
    jatuh_tempo = tgl_trx if is_ritel else tgl_trx + timedelta(days=30)
    return {
        "no_trx": no_trx, "id_pelanggan": pelanggan["id"],
        "nama_pelanggan": pelanggan["nama"], "tipe_pelanggan": pelanggan["tipe"],
        "salesman": salesman, "tanggal": tgl_trx.isoformat(),
        "jatuh_tempo": jatuh_tempo.isoformat(),
        "status": "Lunas" if is_ritel else "Belum Lunas",
        "subtotal": subtotal, "diskon_persen": diskon, "nilai_diskon": nilai_diskon,
        "total": total, "sisa_piutang": 0.0 if is_ritel else total,
        "total_retur": 0.0, "peringatan_kredit": kredit_info["peringatan"], "detail": detail,
    }


def laporan_produk_terlaris(daftar_transaksi: list, produk_map: dict) -> list:
    """Menyusun laporan peringkat produk terlaris berdasarkan total unit terjual."""
    rekap = {}
    for trx in daftar_transaksi:
        for item in trx.get("detail", []):
            kode = item["kode"]
            qty_netto = item["qty"] - item.get("qty_retur", 0)
            if kode not in rekap:
                nama = produk_map.get(kode, {}).get("nama", item.get("nama", kode))
                rekap[kode] = {"kode": kode, "nama": nama, "total_qty": 0, "total_omzet": 0.0}
            rekap[kode]["total_qty"] += qty_netto
            rekap[kode]["total_omzet"] = round(
                rekap[kode]["total_omzet"] + qty_netto * item["harga_netto"], 2
            )
    return sorted(rekap.values(), key=lambda x: x["total_qty"], reverse=True)


def analisis_margin(daftar_transaksi: list, produk_map: dict) -> list:
    """Menghitung analisis margin keuntungan rupiah dan persentase per produk."""
    rekap = {}
    for trx in daftar_transaksi:
        for item in trx.get("detail", []):
            kode = item["kode"]
            qty = item["qty"] - item.get("qty_retur", 0)
            prod = produk_map[kode]
            omzet = round(qty * item["harga_netto"], 2)
            modal = round(qty * float(prod["harga_modal"]), 2)
            if kode not in rekap:
                rekap[kode] = {"kode": kode, "nama": prod["nama"], "omzet": 0.0, "modal": 0.0}
            rekap[kode]["omzet"] = round(rekap[kode]["omzet"] + omzet, 2)
            rekap[kode]["modal"] = round(rekap[kode]["modal"] + modal, 2)
    hasil = []
    for data in rekap.values():
        margin_rp = round(data["omzet"] - data["modal"], 2)
        margin_persen = round((margin_rp / data["omzet"]) * 100, 2) if data["omzet"] > 0 else 0.0
        hasil.append({**data, "margin_rp": margin_rp, "margin_persen": margin_persen})
    return sorted(hasil, key=lambda x: x["margin_rp"], reverse=True)
