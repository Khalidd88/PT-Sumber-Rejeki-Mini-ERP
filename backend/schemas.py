"""Skema Pydantic v2 untuk request dan response API PT Sumber Rejeki."""

from pydantic import BaseModel, ConfigDict, Field


class LoginRequest(BaseModel):
    """Request login portal internal atau mitra."""

    username: str
    password: str


class LoginResponse(BaseModel):
    """Response hasil login sesuai kontrak API."""

    user_id: int
    nama: str
    role: str
    id_pelanggan: str | None = None


class ProdukBase(BaseModel):
    """Atribut dasar master produk."""

    kode: str
    nama: str
    harga_modal: float = Field(ge=0)
    harga_ritel: float = Field(ge=0)
    reorder_point: int = Field(ge=0)


class ProdukCreate(ProdukBase):
    """Request tambah/perbarui produk."""


class ProdukOut(ProdukBase):
    """Response data produk."""

    model_config = ConfigDict(from_attributes=True)


class PelangganBase(BaseModel):
    """Atribut dasar master pelanggan."""

    id: str
    nama: str
    tipe: str
    batas_kredit: float = Field(ge=0)
    lat: float
    lng: float


class PelangganCreate(PelangganBase):
    """Request tambah pelanggan baru."""


class PelangganOut(PelangganBase):
    """Response data pelanggan."""

    model_config = ConfigDict(from_attributes=True)


class GudangOut(BaseModel):
    """Response data master gudang."""

    model_config = ConfigDict(from_attributes=True)

    kode: str
    nama: str
    lat: float
    lng: float


class ItemTransaksiIn(BaseModel):
    """Item produk dan kuantitas dalam transaksi."""

    kode: str
    qty: int = Field(gt=0)


class TransaksiRequest(BaseModel):
    """Request simulasi atau pembuatan transaksi penjualan."""

    id_pelanggan: str
    kode_gudang: str = "GDG-JKT"
    items: list[ItemTransaksiIn]
    salesman: str = "Admin"
    nama_sales: str | None = None
    no_trx: str | None = None
    tanggal: str | None = None


class DetailTransaksiOut(BaseModel):
    """Rincian item dalam response transaksi."""

    kode: str
    nama: str
    qty: int
    qty_retur: int
    harga_satuan: float
    harga_netto: float
    subtotal: float


class TransaksiOut(BaseModel):
    """Response hasil simulasi atau penyimpanan transaksi."""

    no_trx: str
    id_pelanggan: str
    nama_pelanggan: str
    tipe_pelanggan: str
    salesman: str
    tanggal: str
    jatuh_tempo: str
    status: str
    subtotal: float
    diskon_persen: float
    nilai_diskon: float
    total: float
    sisa_piutang: float
    total_retur: float
    peringatan_kredit: str | None = None
    detail: list[DetailTransaksiOut]


class StokItemStatus(BaseModel):
    """Status stok satu produk di dalam gudang."""

    kode_produk: str
    nama_produk: str
    qty: int
    reorder_point: int
    status_stok: str


class GudangMapStatus(BaseModel):
    """Status agregat gudang untuk visualisasi peta 3D."""

    kode: str
    nama: str
    lat: float
    lng: float
    status_warna: str
    total_stok: int
    stok_produk: list[StokItemStatus]


class MutasiRekomendasiRequest(BaseModel):
    """Request pencarian gudang terdekat untuk mutasi stok."""

    kode_gudang_asal: str
    kode_produk: str
    qty_dibutuhkan: int = Field(gt=0)


class KandidatMutasi(BaseModel):
    """Kandidat gudang sumber mutasi beserta jarak Haversine."""

    kode_gudang: str
    nama: str
    stok_tersedia: int
    jarak_km: float


class MutasiRekomendasiResponse(BaseModel):
    """Response rekomendasi mutasi stok antar gudang."""

    perlu_mutasi: bool
    kekurangan: int
    kandidat: list[KandidatMutasi]


class MutasiEksekusiRequest(BaseModel):
    """Request eksekusi perpindahan stok antar gudang."""

    kode_asal: str
    kode_tujuan: str
    kode_produk: str
    qty: int = Field(gt=0)


class MutasiEksekusiResponse(BaseModel):
    """Response hasil eksekusi mutasi stok."""

    kode_asal: str
    kode_tujuan: str
    kode_produk: str
    qty: int
    status: str


class TransaksiDetailItemOut(BaseModel):
    """Rincian item produk yang dibeli dalam satu transaksi."""

    kode_produk: str
    nama_produk: str
    qty: int
    qty_retur: int
    harga_satuan: float
    harga_netto: float
    subtotal: float


class TransaksiDetailResponse(BaseModel):
    """Response detail transaksi lengkap beserta daftar item untuk kebutuhan retur."""

    no_trx: str
    id_pelanggan: str
    nama_pelanggan: str
    tipe_pelanggan: str
    salesman: str
    kode_gudang: str
    tanggal: str
    jatuh_tempo: str
    status: str
    total: float
    sisa_piutang: float
    items: list[TransaksiDetailItemOut]


class PiutangOut(BaseModel):
    """Response daftar umur piutang aktif."""

    no_trx: str
    id_pelanggan: str
    nama_pelanggan: str
    sisa_piutang: float
    umur_hari: int
    hari_telat: int
    kategori: str


class BayarRequest(BaseModel):
    """Request pembayaran cicilan atau pelunasan piutang."""

    jumlah_bayar: float = Field(gt=0)


class BayarResponse(BaseModel):
    """Response setelah pembayaran piutang dicatat."""

    no_trx: str
    status: str
    sisa_piutang: float


class ReturRequest(BaseModel):
    """Request retur penjualan ke gudang tertentu."""

    no_trx: str
    kode_gudang: str
    kode_produk: str
    qty_retur: int = Field(gt=0)


class ReturResponse(BaseModel):
    """Response hasil pemrosesan retur penjualan."""

    no_trx: str
    kode_produk: str
    qty_retur: int
    nilai_retur: float
    status: str
    sisa_piutang: float


class KomisiItem(BaseModel):
    """Rincian komisi per salesman."""

    salesman: str
    komisi: float


class KomisiResponse(BaseModel):
    """Response total dan rincian komisi salesman."""

    total_komisi: float
    rincian: list[KomisiItem]


class LaporanRingkasanResponse(BaseModel):
    """Response ringkasan laporan terlaris, margin, dan penjualan salesman."""

    total_omzet: float
    total_piutang: float
    produk_terlaris: list[dict]
    analisis_margin: list[dict]
    penjualan_salesman: list[dict]


class HasilUjiItem(BaseModel):
    """Hasil satu skenario pengujian dari data_uji.py."""

    fitur: str
    skenario: str
    status: str
    detail: str


class RunTestsResponse(BaseModel):
    """Response eksekusi Live Test Runner."""

    total: int
    passed: int
    failed: int
    results: list[HasilUjiItem]
