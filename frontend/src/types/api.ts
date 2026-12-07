export type UserRole = 'INTERNAL' | 'MITRA'

export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  user_id: number
  nama: string
  role: UserRole
  id_pelanggan: string | null
}

export interface ProdukOut {
  kode: string
  nama: string
  harga_modal: number
  harga_ritel: number
  reorder_point: number
}

export interface PelangganOut {
  id: string
  nama: string
  tipe: 'Ritel' | 'Grosir' | 'Distributor' | string
  batas_kredit: number
  lat: number
  lng: number
}

export interface GudangOut {
  kode: string
  nama: string
  lat: number
  lng: number
}

export interface StokItemStatus {
  kode_produk: string
  nama_produk: string
  qty: number
  reorder_point: number
  status_stok: 'aman' | 'menipis' | 'kosong' | string
}

export interface GudangMapStatus {
  kode: string
  nama: string
  lat: number
  lng: number
  status_warna: 'green' | 'yellow' | 'red' | string
  total_stok: number
  stok_produk: StokItemStatus[]
}

export interface ItemTransaksiIn {
  kode: string
  qty: number
}

export interface TransaksiRequest {
  id_pelanggan: string
  kode_gudang: string
  items: ItemTransaksiIn[]
  salesman?: string
  nama_sales?: string
  no_trx?: string | null
  tanggal?: string | null
}

export interface DetailTransaksiOut {
  kode: string
  nama: string
  qty: number
  qty_retur: number
  harga_satuan: number
  harga_netto: number
  subtotal: number
}

export interface TransaksiOut {
  no_trx: string
  id_pelanggan: string
  nama_pelanggan: string
  tipe_pelanggan: string
  salesman: string
  tanggal: string
  jatuh_tempo: string
  status: string
  subtotal: number
  diskon_persen: number
  nilai_diskon: number
  total: number
  sisa_piutang: number
  total_retur: number
  peringatan_kredit: string | null
  detail: DetailTransaksiOut[]
}

export interface MutasiRekomendasiRequest {
  kode_gudang_asal: string
  kode_produk: string
  qty_dibutuhkan: number
}

export interface KandidatMutasi {
  kode_gudang: string
  nama: string
  stok_tersedia: number
  jarak_km: number
}

export interface MutasiRekomendasiResponse {
  perlu_mutasi: boolean
  kekurangan: number
  kandidat: KandidatMutasi[]
}

export interface MutasiEksekusiRequest {
  kode_asal: string
  kode_tujuan: string
  kode_produk: string
  qty: number
}

export interface MutasiEksekusiResponse {
  kode_asal: string
  kode_tujuan: string
  kode_produk: string
  qty: number
  status: string
}

export interface TransaksiDetailItemOut {
  kode_produk: string
  nama_produk: string
  qty: number
  qty_retur: number
  harga_satuan: number
  harga_netto: number
  subtotal: number
}

export interface TransaksiDetailResponse {
  no_trx: string
  id_pelanggan: string
  nama_pelanggan: string
  tipe_pelanggan: string
  salesman: string
  kode_gudang: string
  tanggal: string
  jatuh_tempo: string
  status: string
  total: number
  sisa_piutang: number
  items: TransaksiDetailItemOut[]
}

export interface PiutangOut {
  no_trx: string
  id_pelanggan: string
  nama_pelanggan: string
  sisa_piutang: number
  umur_hari: number
  hari_telat: number
  kategori: string
}

export interface BayarRequest {
  jumlah_bayar: number
}

export interface BayarResponse {
  no_trx: string
  status: string
  sisa_piutang: number
}

export interface ReturRequest {
  no_trx: string
  kode_gudang: string
  kode_produk: string
  qty_retur: number
}

export interface ReturResponse {
  no_trx: string
  kode_produk: string
  qty_retur: number
  nilai_retur: number
  status: string
  sisa_piutang: number
}

export interface KomisiItem {
  salesman: string
  komisi: number
}

export interface KomisiResponse {
  total_komisi: number
  rincian: KomisiItem[]
}

export interface ProdukTerlarisItem {
  kode: string
  nama: string
  total_qty: number
  total_omzet: number
}

export interface AnalisisMarginItem {
  kode: string
  nama: string
  omzet: number
  modal: number
  margin_rp: number
  margin_persen: number
}

export interface PenjualanSalesmanItem {
  salesman: string
  total_penjualan: number
}

export interface LaporanRingkasanResponse {
  total_omzet: number
  total_piutang: number
  produk_terlaris: ProdukTerlarisItem[]
  analisis_margin: AnalisisMarginItem[]
  penjualan_salesman: PenjualanSalesmanItem[]
}

export interface HasilUjiItem {
  fitur: string
  skenario: string
  status: 'PASS' | 'FAIL' | string
  detail: string
}

export interface RunTestsResponse {
  total: number
  passed: number
  failed: number
  results: HasilUjiItem[]
}
