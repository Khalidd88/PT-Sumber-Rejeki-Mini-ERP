"""FastAPI layer dengan pola adapter antara database SQLAlchemy dan Core Engine."""

from datetime import date
from pathlib import Path
import sys
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from data_uji import jalankan_semua_uji
from database import Base, engine, get_db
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
from modul_a import (
    analisis_margin,
    buat_transaksi,
    laporan_produk_terlaris,
)
from modul_b import (
    catat_bayar,
    daftar_umur_piutang,
    eksekusi_mutasi,
    komisi,
    kurangi_stok,
    proses_retur,
    rekomendasi_mutasi,
)
from schemas import (
    BayarRequest,
    BayarResponse,
    GudangMapStatus,
    GudangOut,
    KomisiResponse,
    LaporanRingkasanResponse,
    LoginRequest,
    LoginResponse,
    MutasiEksekusiRequest,
    MutasiEksekusiResponse,
    MutasiRekomendasiRequest,
    MutasiRekomendasiResponse,
    PelangganCreate,
    PelangganOut,
    PiutangOut,
    ProdukCreate,
    ProdukOut,
    ReturRequest,
    ReturResponse,
    RunTestsResponse,
    TransaksiDetailResponse,
    TransaksiOut,
    TransaksiRequest,
)

Base.metadata.create_all(bind=engine)

app = FastAPI(title="PT Sumber Rejeki Mini-ERP API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _produk_map(db: Session) -> dict:
    """Mengonversi seluruh produk DB ke dictionary untuk Core Engine."""
    return {
        p.kode: {
            "kode": p.kode, "nama": p.nama,
            "harga_modal": p.harga_modal, "harga_ritel": p.harga_ritel,
            "reorder_point": p.reorder_point,
        }
        for p in db.query(Produk).all()
    }


def _pelanggan_dict(p: Pelanggan) -> dict:
    """Mengonversi objek ORM Pelanggan ke dictionary."""
    return {
        "id": p.id, "nama": p.nama, "tipe": p.tipe,
        "batas_kredit": p.batas_kredit, "lat": p.lat, "lng": p.lng,
    }


def _stok_map(db: Session) -> dict:
    """Mengonversi tabel stok_gudang ke nested dict {kode_gudang: {kode_produk: qty}}."""
    stok: dict = {}
    for row in db.query(StokGudang).all():
        stok.setdefault(row.kode_gudang, {})[row.kode_produk] = row.qty
    return stok


def _trx_to_dict(db: Session, trx: Transaksi, pel: Pelanggan | None = None) -> dict:
    """Mengonversi objek ORM Transaksi beserta detailnya ke dictionary."""
    if pel is None:
        pel = db.query(Pelanggan).filter_by(id=trx.id_pelanggan).first()
    pel_nama = pel.nama if pel else trx.id_pelanggan
    pel_tipe = pel.tipe if pel else "Ritel"
    details = db.query(DetailTransaksi).filter_by(no_trx=trx.no_trx).all()
    p_map = {p.kode: p.nama for p in db.query(Produk).all()}
    return {
        "no_trx": trx.no_trx, "id_pelanggan": trx.id_pelanggan,
        "nama_pelanggan": pel_nama, "tipe_pelanggan": pel_tipe,
        "salesman": trx.salesman, "tanggal": trx.tanggal.isoformat(),
        "jatuh_tempo": trx.jatuh_tempo.isoformat(), "status": trx.status,
        "subtotal": trx.subtotal, "diskon_persen": trx.diskon_persen,
        "nilai_diskon": trx.nilai_diskon, "total": trx.total,
        "sisa_piutang": trx.sisa_piutang, "total_retur": trx.total_retur,
        "peringatan_kredit": trx.peringatan_kredit,
        "detail": [
            {
                "kode": d.kode_produk, "nama": p_map.get(d.kode_produk, d.kode_produk),
                "qty": d.qty, "qty_retur": d.qty_retur,
                "harga_satuan": d.harga_satuan, "harga_netto": d.harga_netto,
                "subtotal": d.subtotal,
            }
            for d in details
        ],
    }


def _all_trx_dicts(db: Session) -> list:
    """Mengambil seluruh transaksi DB dalam format dictionary Core Engine."""
    pel_map = {p.id: p for p in db.query(Pelanggan).all()}
    return [_trx_to_dict(db, t, pel_map.get(t.id_pelanggan)) for t in db.query(Transaksi).all()]


def _piutang_pelanggan(db: Session, id_pelanggan: str) -> float:
    """Menghitung total sisa piutang berjalan untuk satu pelanggan."""
    rows = db.query(Transaksi).filter_by(id_pelanggan=id_pelanggan, status="Belum Lunas").all()
    return sum(r.sisa_piutang for r in rows)


@app.post("/api/auth/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Memverifikasi kredensial pengguna untuk Portal Internal atau Portal Mitra."""
    user = db.query(User).filter_by(username=payload.username, password=payload.password).first()
    if not user:
        raise HTTPException(status_code=401, detail="Username atau password salah.")
    return LoginResponse(
        user_id=user.id, nama=user.nama, role=user.role, id_pelanggan=user.id_pelanggan
    )


@app.get("/api/produk", response_model=list[ProdukOut])
def list_produk(db: Session = Depends(get_db)):
    """Mengambil seluruh daftar master produk."""
    return db.query(Produk).order_by(Produk.kode).all()


@app.post("/api/produk", response_model=ProdukOut)
def create_produk(payload: ProdukCreate, db: Session = Depends(get_db)):
    """Menambah atau memperbarui data master produk."""
    existing = db.query(Produk).filter_by(kode=payload.kode).first()
    if existing:
        for k, v in payload.model_dump().items():
            setattr(existing, k, v)
        db.commit()
        db.refresh(existing)
        return existing
    item = Produk(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.get("/api/pelanggan", response_model=list[PelangganOut])
def list_pelanggan(db: Session = Depends(get_db)):
    """Mengambil seluruh daftar master pelanggan."""
    return db.query(Pelanggan).order_by(Pelanggan.id).all()


@app.post("/api/pelanggan", response_model=PelangganOut)
def create_pelanggan(payload: PelangganCreate, db: Session = Depends(get_db)):
    """Menambah data master pelanggan baru."""
    if db.query(Pelanggan).filter_by(id=payload.id).first():
        raise HTTPException(status_code=400, detail="ID pelanggan sudah terdaftar.")
    item = Pelanggan(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@app.get("/api/gudang", response_model=list[GudangOut])
def list_gudang(db: Session = Depends(get_db)):
    """Mengambil seluruh daftar master gudang."""
    return db.query(Gudang).order_by(Gudang.kode).all()


@app.get("/api/gudang/map-status", response_model=list[GudangMapStatus])
def gudang_map_status(db: Session = Depends(get_db)):
    """Mengambil status stok dan indikator warna setiap gudang untuk peta 3D."""
    p_map = _produk_map(db)
    s_map = _stok_map(db)
    hasil = []
    for g in db.query(Gudang).order_by(Gudang.kode).all():
        stok_g = s_map.get(g.kode, {})
        items = []
        warna = "green"
        for kode_p, prod in sorted(p_map.items()):
            qty = int(stok_g.get(kode_p, 0))
            rop = int(prod["reorder_point"])
            status_stok = "kosong" if qty == 0 else ("menipis" if qty <= rop else "aman")
            if qty == 0:
                warna = "red"
            elif qty <= rop and warna != "red":
                warna = "yellow"
            items.append({
                "kode_produk": kode_p, "nama_produk": prod["nama"],
                "qty": qty, "reorder_point": rop, "status_stok": status_stok,
            })
        hasil.append({
            "kode": g.kode, "nama": g.nama, "lat": g.lat, "lng": g.lng,
            "status_warna": warna, "total_stok": sum(i["qty"] for i in items),
            "stok_produk": items,
        })
    return hasil


@app.post("/api/transaksi/simulasi", response_model=TransaksiOut)
def simulasi_transaksi(payload: TransaksiRequest, db: Session = Depends(get_db)):
    """Mensimulasikan perhitungan harga bertingkat, diskon, dan cek kredit tanpa menyimpan."""
    pel = db.query(Pelanggan).filter_by(id=payload.id_pelanggan).first()
    if not pel:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan.")
    try:
        items = [i.model_dump() for i in payload.items]
        return buat_transaksi(
            no_trx=payload.no_trx or "SIMULASI",
            pelanggan=_pelanggan_dict(pel),
            items=items,
            produk_map=_produk_map(db),
            piutang_berjalan=_piutang_pelanggan(db, pel.id),
            salesman=payload.nama_sales or payload.salesman,
            tanggal=payload.tanggal,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/transaksi", response_model=TransaksiOut)
def buat_transaksi_baru(payload: TransaksiRequest, db: Session = Depends(get_db)):
    """Membuat transaksi penjualan baru, memotong stok gudang, dan menyimpan ke DB."""
    pel = db.query(Pelanggan).filter_by(id=payload.id_pelanggan).first()
    if not pel:
        raise HTTPException(status_code=404, detail="Pelanggan tidak ditemukan.")
    stok = _stok_map(db)
    try:
        for item in payload.items:
            stok = kurangi_stok(stok, payload.kode_gudang, item.kode, item.qty)
        no_trx = payload.no_trx or f"TRX-{uuid4().hex[:8].upper()}"
        trx_data = buat_transaksi(
            no_trx=no_trx,
            pelanggan=_pelanggan_dict(pel),
            items=[i.model_dump() for i in payload.items],
            produk_map=_produk_map(db),
            piutang_berjalan=_piutang_pelanggan(db, pel.id),
            salesman=payload.nama_sales or payload.salesman,
            tanggal=payload.tanggal,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    for item in payload.items:
        row = db.query(StokGudang).filter_by(kode_gudang=payload.kode_gudang, kode_produk=item.kode).first()
        row.qty = stok[payload.kode_gudang][item.kode]

    trx_row = Transaksi(
        no_trx=trx_data["no_trx"], id_pelanggan=trx_data["id_pelanggan"],
        salesman=trx_data["salesman"],
        tanggal=date.fromisoformat(trx_data["tanggal"]),
        jatuh_tempo=date.fromisoformat(trx_data["jatuh_tempo"]),
        status=trx_data["status"], subtotal=trx_data["subtotal"],
        diskon_persen=trx_data["diskon_persen"], nilai_diskon=trx_data["nilai_diskon"],
        total=trx_data["total"], sisa_piutang=trx_data["sisa_piutang"],
        total_retur=0.0, peringatan_kredit=trx_data["peringatan_kredit"],
    )
    db.add(trx_row)
    db.flush()
    for d in trx_data["detail"]:
        db.add(DetailTransaksi(
            no_trx=trx_data["no_trx"], kode_produk=d["kode"],
            qty=d["qty"], qty_retur=0, harga_satuan=d["harga_satuan"],
            harga_netto=d["harga_netto"], subtotal=d["subtotal"],
        ))
    db.commit()
    return trx_data


@app.get("/api/transaksi/{no_trx}", response_model=TransaksiDetailResponse)
def get_transaksi_detail(no_trx: str, db: Session = Depends(get_db)):
    """Mengambil detail transaksi beserta daftar item yang dibeli untuk validasi retur."""
    trx_row = db.query(Transaksi).filter_by(no_trx=no_trx).first()
    if not trx_row:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan.")
    trx_dict = _trx_to_dict(db, trx_row)
    return TransaksiDetailResponse(
        no_trx=trx_dict["no_trx"],
        id_pelanggan=trx_dict["id_pelanggan"],
        nama_pelanggan=trx_dict["nama_pelanggan"],
        tipe_pelanggan=trx_dict["tipe_pelanggan"],
        salesman=trx_dict["salesman"],
        kode_gudang="GDG-JKT",
        tanggal=trx_dict["tanggal"],
        jatuh_tempo=trx_dict["jatuh_tempo"],
        status=trx_dict["status"],
        total=trx_dict["total"],
        sisa_piutang=trx_dict["sisa_piutang"],
        items=[
            {
                "kode_produk": d["kode"],
                "nama_produk": d["nama"],
                "qty": d["qty"],
                "qty_retur": d["qty_retur"],
                "harga_satuan": d["harga_satuan"],
                "harga_netto": d["harga_netto"],
                "subtotal": d["subtotal"],
            }
            for d in trx_dict["detail"]
        ],
    )


@app.post("/api/mutasi/rekomendasi", response_model=MutasiRekomendasiResponse)
def mutasi_rekomendasi(payload: MutasiRekomendasiRequest, db: Session = Depends(get_db)):
    """Mencari gudang terdekat menggunakan Haversine untuk memenuhi kekurangan stok."""
    gudang_list = [
        {"kode": g.kode, "nama": g.nama, "lat": g.lat, "lng": g.lng}
        for g in db.query(Gudang).all()
    ]
    asal = next((g for g in gudang_list if g["kode"] == payload.kode_gudang_asal), None)
    if not asal:
        raise HTTPException(status_code=404, detail="Gudang asal tidak ditemukan.")
    return rekomendasi_mutasi(asal, gudang_list, _stok_map(db), payload.kode_produk, payload.qty_dibutuhkan)


@app.post("/api/mutasi/eksekusi", response_model=MutasiEksekusiResponse)
def mutasi_eksekusi(payload: MutasiEksekusiRequest, db: Session = Depends(get_db)):
    """Mengeksekusi mutasi stok antar gudang dan mencatat riwayat mutasi di DB."""
    stok = _stok_map(db)
    try:
        stok_baru, catatan = eksekusi_mutasi(
            stok, payload.kode_asal, payload.kode_tujuan, payload.kode_produk, payload.qty
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    for kd_g in (payload.kode_asal, payload.kode_tujuan):
        row = db.query(StokGudang).filter_by(kode_gudang=kd_g, kode_produk=payload.kode_produk).first()
        if row:
            row.qty = stok_baru[kd_g][payload.kode_produk]
        else:
            db.add(StokGudang(kode_gudang=kd_g, kode_produk=payload.kode_produk, qty=stok_baru[kd_g][payload.kode_produk]))
    db.add(MutasiStok(
        kode_asal=payload.kode_asal, kode_tujuan=payload.kode_tujuan,
        kode_produk=payload.kode_produk, qty=payload.qty, status="Selesai", tanggal=date.today(),
    ))
    db.commit()
    return catatan


@app.get("/api/piutang", response_model=list[PiutangOut])
def list_piutang(db: Session = Depends(get_db)):
    """Mengambil daftar piutang belum lunas beserta umur piutang."""
    return daftar_umur_piutang(_all_trx_dicts(db))


@app.post("/api/piutang/{no_trx}/bayar", response_model=BayarResponse)
def bayar_piutang(no_trx: str, payload: BayarRequest, db: Session = Depends(get_db)):
    """Mencatat pembayaran cicilan atau pelunasan piutang pada transaksi."""
    trx_row = db.query(Transaksi).filter_by(no_trx=no_trx).first()
    if not trx_row:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan.")
    try:
        trx_baru = catat_bayar(_trx_to_dict(db, trx_row), payload.jumlah_bayar)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    trx_row.sisa_piutang = trx_baru["sisa_piutang"]
    trx_row.status = trx_baru["status"]
    db.commit()
    return BayarResponse(no_trx=no_trx, status=trx_row.status, sisa_piutang=trx_row.sisa_piutang)


@app.post("/api/retur", response_model=ReturResponse)
def retur_penjualan(payload: ReturRequest, db: Session = Depends(get_db)):
    """Memproses retur penjualan dengan mengembalikan stok ke gudang dan memotong tagihan."""
    trx_row = db.query(Transaksi).filter_by(no_trx=payload.no_trx).first()
    if not trx_row:
        raise HTTPException(status_code=404, detail="Transaksi tidak ditemukan.")
    try:
        trx_baru, stok_baru, info = proses_retur(
            _trx_to_dict(db, trx_row), _stok_map(db),
            payload.kode_gudang, payload.kode_produk, payload.qty_retur,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    trx_row.total_retur = trx_baru["total_retur"]
    trx_row.total = trx_baru["total"]
    trx_row.sisa_piutang = trx_baru["sisa_piutang"]
    trx_row.status = trx_baru["status"]
    det = db.query(DetailTransaksi).filter_by(no_trx=payload.no_trx, kode_produk=payload.kode_produk).first()
    det_baru = next(d for d in trx_baru["detail"] if d["kode"] == payload.kode_produk)
    det.qty_retur = det_baru["qty_retur"]
    det.subtotal = det_baru["subtotal"]
    stok_row = db.query(StokGudang).filter_by(kode_gudang=payload.kode_gudang, kode_produk=payload.kode_produk).first()
    if stok_row:
        stok_row.qty = stok_baru[payload.kode_gudang][payload.kode_produk]
    else:
        db.add(StokGudang(kode_gudang=payload.kode_gudang, kode_produk=payload.kode_produk, qty=stok_baru[payload.kode_gudang][payload.kode_produk]))
    db.commit()
    return ReturResponse(
        no_trx=payload.no_trx, kode_produk=payload.kode_produk,
        qty_retur=payload.qty_retur, nilai_retur=info["nilai_retur"],
        status=trx_row.status, sisa_piutang=trx_row.sisa_piutang,
    )


@app.get("/api/komisi", response_model=KomisiResponse)
def get_komisi(db: Session = Depends(get_db)):
    """Menghitung komisi 2% per salesman dari seluruh transaksi berstatus Lunas."""
    rekap = komisi(_all_trx_dicts(db))
    rincian = [{"salesman": k, "komisi": v} for k, v in sorted(rekap.items())]
    return KomisiResponse(total_komisi=round(sum(rekap.values()), 2), rincian=rincian)


@app.get("/api/laporan/ringkasan", response_model=LaporanRingkasanResponse)
def get_laporan_ringkasan(db: Session = Depends(get_db)):
    """Menyajikan ringkasan omzet, piutang, produk terlaris, margin, dan penjualan salesman."""
    trxs = _all_trx_dicts(db)
    p_map = _produk_map(db)
    sales_map: dict = {}
    for t in trxs:
        s = t["salesman"]
        sales_map[s] = round(sales_map.get(s, 0.0) + t["total"], 2)
    return LaporanRingkasanResponse(
        total_omzet=round(sum(t["total"] for t in trxs), 2),
        total_piutang=round(sum(t["sisa_piutang"] for t in trxs), 2),
        produk_terlaris=laporan_produk_terlaris(trxs, p_map),
        analisis_margin=analisis_margin(trxs, p_map),
        penjualan_salesman=[
            {"salesman": k, "total_penjualan": v} for k, v in sorted(sales_map.items())
        ],
    )


@app.post("/api/system/run-tests", response_model=RunTestsResponse)
def run_system_tests():
    """Menjalankan pengujian Core Engine dari data_uji.py dan mengembalikan hasil JSON."""
    results = jalankan_semua_uji()
    passed = sum(1 for r in results if r["status"] == "PASS")
    return RunTestsResponse(
        total=len(results), passed=passed, failed=len(results) - passed, results=results
    )
