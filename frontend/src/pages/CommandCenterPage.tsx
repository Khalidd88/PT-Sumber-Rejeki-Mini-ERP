import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Award,
  RefreshCw,
  TrendingUp,
  Wallet,
  Warehouse,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { WarehouseMap3D } from '../components/WarehouseMap3D'
import { api, extractErrorMessage } from '../lib/api'
import { formatNumber, formatPercent, formatRupiah } from '../lib/format'
import type { GudangMapStatus, KomisiResponse, LaporanRingkasanResponse } from '../types/api'

export function CommandCenterPage() {
  const [laporan, setLaporan] = useState<LaporanRingkasanResponse | null>(null)
  const [komisi, setKomisi] = useState<KomisiResponse | null>(null)
  const [warehouses, setWarehouses] = useState<GudangMapStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [lapRes, komRes, mapRes] = await Promise.all([
        api.getLaporanRingkasan(),
        api.getKomisi(),
        api.getGudangMapStatus(),
      ])
      setLaporan(lapRes)
      setKomisi(komRes)
      setWarehouses(mapRes)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const gudangSiaga = warehouses.filter((g) => g.status_warna !== 'green').length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Command Center</h1>
          <p className="text-xs text-slate-500">
            Ringkasan operasional penjualan, piutang, margin produk, dan kesehatan stok multi-gudang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#059669] hover:text-[#059669] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#E11D48]/30 bg-rose-50 px-4 py-3 text-sm font-medium text-[#E11D48]">
          {error}
        </div>
      )}

      {loading && !laporan ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-[#E2E8F0] bg-white p-5" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Total Omzet</span>
                <TrendingUp className="h-4 w-4 text-[#059669]" />
              </div>
              <div className="font-num mt-2 text-2xl font-bold text-[#0F172A]">
                {formatRupiah(laporan?.total_omzet ?? 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Akumulasi seluruh transaksi penjualan
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Total Piutang Aktif</span>
                <Wallet className="h-4 w-4 text-[#D97706]" />
              </div>
              <div className="font-num mt-2 text-2xl font-bold text-[#D97706]">
                {formatRupiah(laporan?.total_piutang ?? 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Tagihan kredit termin 30 hari berjalan
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Total Komisi Sales (2%)</span>
                <Award className="h-4 w-4 text-[#059669]" />
              </div>
              <div className="font-num mt-2 text-2xl font-bold text-[#059669]">
                {formatRupiah(komisi?.total_komisi ?? 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Khusus dari transaksi berstatus Lunas
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Status Gudang</span>
                {gudangSiaga > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                ) : (
                  <Warehouse className="h-4 w-4 text-[#059669]" />
                )}
              </div>
              <div className="font-num mt-2 text-2xl font-bold text-[#0F172A]">
                {warehouses.length - gudangSiaga}/{warehouses.length}{' '}
                <span className="font-sans text-sm font-semibold text-slate-500">Aman</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {gudangSiaga > 0
                  ? `${gudangSiaga} gudang memiliki stok <= reorder point`
                  : 'Seluruh stok gudang di atas reorder point'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Produk Terlaris (Unit)</h2>
                  <p className="text-xs text-slate-500">Peringkat volume terjual bersih setelah retur</p>
                </div>
              </div>
              {laporan && laporan.produk_terlaris.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={laporan.produk_terlaris} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="kode" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        formatter={(val: number) => [`${formatNumber(val)} unit`, 'Terjual']}
                        contentStyle={{
                          borderRadius: 8,
                          border: '1px solid #E2E8F0',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="total_qty" fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-64 items-center justify-center text-xs text-slate-500">
                  Belum ada data transaksi penjualan.
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Analisis Margin per Produk</h2>
                  <p className="text-xs text-slate-500">Perbandingan omzet, modal, dan laba rupiah</p>
                </div>
              </div>
              {laporan && laporan.analisis_margin.length > 0 ? (
                <div className="space-y-4">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={laporan.analisis_margin} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="kode" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip
                          formatter={(val: number, name: string) => [
                            formatRupiah(val),
                            name === 'margin_rp' ? 'Margin (Rp)' : 'Omzet',
                          ]}
                          contentStyle={{
                            borderRadius: 8,
                            border: '1px solid #E2E8F0',
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="omzet" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="margin_rp" fill="#059669" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-[11px] text-slate-500">
                          <th className="py-1.5 font-semibold">Kode</th>
                          <th className="py-1.5 font-semibold">Produk</th>
                          <th className="py-1.5 text-right font-semibold">Margin (Rp)</th>
                          <th className="py-1.5 text-right font-semibold">Margin %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {laporan.analisis_margin.map((m) => (
                          <tr key={m.kode}>
                            <td className="font-num py-1.5 text-slate-600">{m.kode}</td>
                            <td className="py-1.5 font-medium text-[#0F172A]">{m.nama}</td>
                            <td className="font-num py-1.5 text-right font-semibold text-[#059669]">
                              {formatRupiah(m.margin_rp)}
                            </td>
                            <td className="font-num py-1.5 text-right text-slate-700">
                              {formatPercent(m.margin_persen)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="flex h-64 items-center justify-center text-xs text-slate-500">
                  Belum ada data analisis margin.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">Mini-Map 3D Status Gudang Jabodetabek</h2>
                <p className="text-xs text-slate-500">
                  Klik pin gudang untuk melihat saldo stok dan ambang reorder point.
                </p>
              </div>
              <Link
                to="/peta"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:underline"
              >
                <span>Buka Peta Penuh</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <WarehouseMap3D warehouses={warehouses} heightClass="h-[340px]" />
          </div>
        </>
      )}
    </div>
  )
}
