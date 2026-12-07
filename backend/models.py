"""Model ORM SQLAlchemy (8 tabel) untuk Sistem Penjualan PT Sumber Rejeki."""

from datetime import date
from sqlalchemy import Column, Date, Float, ForeignKey, Integer, String, UniqueConstraint
from database import Base


class User(Base):
    """Tabel akun pengguna untuk Portal Internal dan Portal Mitra."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password = Column(String(128), nullable=False)
    nama = Column(String(100), nullable=False)
    role = Column(String(20), nullable=False)  # INTERNAL atau MITRA
    id_pelanggan = Column(String(30), ForeignKey("pelanggan.id"), nullable=True)


class Gudang(Base):
    """Tabel master gudang beserta koordinat geografis untuk Peta 3D & Haversine."""

    __tablename__ = "gudang"

    kode = Column(String(30), primary_key=True)
    nama = Column(String(100), nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)


class Produk(Base):
    """Tabel master produk dengan harga modal, harga ritel, dan reorder point."""

    __tablename__ = "produk"

    kode = Column(String(30), primary_key=True)
    nama = Column(String(120), nullable=False)
    harga_modal = Column(Float, nullable=False)
    harga_ritel = Column(Float, nullable=False)
    reorder_point = Column(Integer, nullable=False, default=20)


class StokGudang(Base):
    """Tabel saldo stok per produk di setiap gudang."""

    __tablename__ = "stok_gudang"
    __table_args__ = (UniqueConstraint("kode_gudang", "kode_produk", name="uq_stok_gudang_produk"),)

    id = Column(Integer, primary_key=True, index=True)
    kode_gudang = Column(String(30), ForeignKey("gudang.kode"), nullable=False)
    kode_produk = Column(String(30), ForeignKey("produk.kode"), nullable=False)
    qty = Column(Integer, nullable=False, default=0)


class Pelanggan(Base):
    """Tabel master pelanggan beserta tipe level harga, batas kredit, dan koordinat."""

    __tablename__ = "pelanggan"

    id = Column(String(30), primary_key=True)
    nama = Column(String(120), nullable=False)
    tipe = Column(String(20), nullable=False)  # Ritel, Grosir, Distributor
    batas_kredit = Column(Float, nullable=False, default=0.0)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)


class Transaksi(Base):
    """Tabel header transaksi penjualan tunai maupun kredit."""

    __tablename__ = "transaksi"

    no_trx = Column(String(40), primary_key=True)
    id_pelanggan = Column(String(30), ForeignKey("pelanggan.id"), nullable=False)
    salesman = Column(String(80), nullable=False, default="Admin")
    tanggal = Column(Date, nullable=False, default=date.today)
    jatuh_tempo = Column(Date, nullable=False, default=date.today)
    status = Column(String(30), nullable=False)  # Lunas / Belum Lunas
    subtotal = Column(Float, nullable=False)
    diskon_persen = Column(Float, nullable=False, default=0.0)
    nilai_diskon = Column(Float, nullable=False, default=0.0)
    total = Column(Float, nullable=False)
    sisa_piutang = Column(Float, nullable=False, default=0.0)
    total_retur = Column(Float, nullable=False, default=0.0)
    peringatan_kredit = Column(String(255), nullable=True)


class DetailTransaksi(Base):
    """Tabel rincian item produk pada setiap transaksi penjualan."""

    __tablename__ = "detail_transaksi"

    id = Column(Integer, primary_key=True, index=True)
    no_trx = Column(String(40), ForeignKey("transaksi.no_trx"), nullable=False)
    kode_produk = Column(String(30), ForeignKey("produk.kode"), nullable=False)
    qty = Column(Integer, nullable=False)
    qty_retur = Column(Integer, nullable=False, default=0)
    harga_satuan = Column(Float, nullable=False)
    harga_netto = Column(Float, nullable=False)
    subtotal = Column(Float, nullable=False)


class MutasiStok(Base):
    """Tabel riwayat perpindahan stok antar gudang."""

    __tablename__ = "mutasi_stok"

    id = Column(Integer, primary_key=True, index=True)
    kode_asal = Column(String(30), ForeignKey("gudang.kode"), nullable=False)
    kode_tujuan = Column(String(30), ForeignKey("gudang.kode"), nullable=False)
    kode_produk = Column(String(30), ForeignKey("produk.kode"), nullable=False)
    qty = Column(Integer, nullable=False)
    status = Column(String(30), nullable=False, default="Selesai")
    tanggal = Column(Date, nullable=False, default=date.today)
