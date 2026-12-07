import axios from 'axios'
import type {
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
  PelangganOut,
  PiutangOut,
  ProdukOut,
  ReturRequest,
  ReturResponse,
  RunTestsResponse,
  TransaksiDetailResponse,
  TransaksiOut,
  TransaksiRequest,
} from '../types/api'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
})

export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg)
    if (err.code === 'ERR_NETWORK') {
      return 'Tidak dapat terhubung ke backend (http://127.0.0.1:8000). Pastikan server FastAPI sedang berjalan.'
    }
    return err.message
  }
  return err instanceof Error ? err.message : 'Terjadi kesalahan tidak terduga.'
}

export const api = {
  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/api/auth/login', payload)
    return data
  },
  getProduk: async (): Promise<ProdukOut[]> => {
    const { data } = await apiClient.get<ProdukOut[]>('/api/produk')
    return data
  },
  createProduk: async (payload: ProdukOut): Promise<ProdukOut> => {
    const { data } = await apiClient.post<ProdukOut>('/api/produk', payload)
    return data
  },
  getPelanggan: async (): Promise<PelangganOut[]> => {
    const { data } = await apiClient.get<PelangganOut[]>('/api/pelanggan')
    return data
  },
  createPelanggan: async (payload: PelangganOut): Promise<PelangganOut> => {
    const { data } = await apiClient.post<PelangganOut>('/api/pelanggan', payload)
    return data
  },
  getGudang: async (): Promise<GudangOut[]> => {
    const { data } = await apiClient.get<GudangOut[]>('/api/gudang')
    return data
  },
  getGudangMapStatus: async (): Promise<GudangMapStatus[]> => {
    const { data } = await apiClient.get<GudangMapStatus[]>('/api/gudang/map-status')
    return data
  },
  simulasiTransaksi: async (payload: TransaksiRequest): Promise<TransaksiOut> => {
    const { data } = await apiClient.post<TransaksiOut>('/api/transaksi/simulasi', payload)
    return data
  },
  buatTransaksi: async (payload: TransaksiRequest): Promise<TransaksiOut> => {
    const { data } = await apiClient.post<TransaksiOut>('/api/transaksi', payload)
    return data
  },
  getTransaksiDetail: async (noTrx: string): Promise<TransaksiDetailResponse> => {
    const { data } = await apiClient.get<TransaksiDetailResponse>(
      `/api/transaksi/${encodeURIComponent(noTrx)}`,
    )
    return data
  },
  rekomendasiMutasi: async (
    payload: MutasiRekomendasiRequest,
  ): Promise<MutasiRekomendasiResponse> => {
    const { data } = await apiClient.post<MutasiRekomendasiResponse>(
      '/api/mutasi/rekomendasi',
      payload,
    )
    return data
  },
  eksekusiMutasi: async (
    payload: MutasiEksekusiRequest,
  ): Promise<MutasiEksekusiResponse> => {
    const { data } = await apiClient.post<MutasiEksekusiResponse>(
      '/api/mutasi/eksekusi',
      payload,
    )
    return data
  },
  getPiutang: async (): Promise<PiutangOut[]> => {
    const { data } = await apiClient.get<PiutangOut[]>('/api/piutang')
    return data
  },
  bayarPiutang: async (noTrx: string, payload: BayarRequest): Promise<BayarResponse> => {
    const { data } = await apiClient.post<BayarResponse>(
      `/api/piutang/${encodeURIComponent(noTrx)}/bayar`,
      payload,
    )
    return data
  },
  prosesRetur: async (payload: ReturRequest): Promise<ReturResponse> => {
    const { data } = await apiClient.post<ReturResponse>('/api/retur', payload)
    return data
  },
  getKomisi: async (): Promise<KomisiResponse> => {
    const { data } = await apiClient.get<KomisiResponse>('/api/komisi')
    return data
  },
  getLaporanRingkasan: async (): Promise<LaporanRingkasanResponse> => {
    const { data } = await apiClient.get<LaporanRingkasanResponse>('/api/laporan/ringkasan')
    return data
  },
  runSystemTests: async (): Promise<RunTestsResponse> => {
    const { data } = await apiClient.post<RunTestsResponse>('/api/system/run-tests')
    return data
  },
}
