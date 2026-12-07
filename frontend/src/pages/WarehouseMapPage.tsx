import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CheckCircle2, RefreshCw, Route } from 'lucide-react'
import { WarehouseMap3D, type ActiveMutationRoute } from '../components/WarehouseMap3D'
import { api, extractErrorMessage } from '../lib/api'
import { formatKm, formatNumber } from '../lib/format'
import type { GudangMapStatus, MutasiRekomendasiResponse } from '../types/api'

export function WarehouseMapPage() {
  const [warehouses, setWarehouses] = useState<GudangMapStatus[]>([])
  const [selectedKode, setSelectedKode] = useState('GDG-JKT')
  const [selectedProduk, setSelectedProduk] = useState('SNK-01')
  const [qtyButuh, setQtyButuh] = useState(100)
  const [rekomendasi, setRekomendasi] = useState<MutasiRekomendasiResponse | null>(null)
  const [activeRoute, setActiveRoute] = useState<ActiveMutationRoute | null>(null)
  const [loading, setLoading] = useState(true)
  const [mutating, setMutating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const loadWarehouses = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getGudangMapStatus()
      setWarehouses(data)
      if (data.length > 0 && !data.some((g) => g.kode === selectedKode)) {
        setSelectedKode(data[0].kode)
      }
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadWarehouses()
  }, [])

  const selectedWarehouse = useMemo(
    () => warehouses.find((w) => w.kode === selectedKode) ?? null,
    [warehouses, selectedKode],
  )

  const handleCekRekomendasi = async () => {
    setError(null)
    setSuccessMsg(null)
    try {
      const rek = await api.rekomendasiMutasi({
        kode_gudang_asal: selectedKode,
        kode_produk: selectedProduk,
        qty_dibutuhkan: qtyButuh,
      })
      setRekomendasi(rek)
      if (rek.perlu_mutasi && rek.kandidat.length > 0 && selectedWarehouse) {
        const sumber = warehouses.find((w) => w.kode === rek.kandidat[0].kode_gudang)
        if (sumber) {
          setActiveRoute({ from: sumber, to: selectedWarehouse })
        }
      } else {
        setActiveRoute(null)
      }
    } catch (err) {
      setError(extractErrorMessage(err))
    }
  }

  const handleEksekusi = async (kodeSumber: string, qty: number) => {
    setMutating(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const res = await api.eksekusiMutasi({
        kode_asal: kodeSumber,
        kode_tujuan: selectedKode,
        kode_produk: selectedProduk,
        qty,
      })
      await loadWarehouses()
      setRekomendasi(null)
      setSuccessMsg(
        `Mutasi ${res.qty} unit ${res.kode_produk} (${res.kode_asal} → ${res.kode_tujuan}) selesai.`,
      )
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setMutating(false)
    }
  }

  const produkOptions = selectedWarehouse?.stok_produk ?? []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Peta 3D Multi-Gudang</h1>
          <p className="text-xs text-slate-500">
            Visualisasi 3D OpenFreeMap, pemantauan reorder point, pencarian gudang terdekat Haversine, dan rute jalan OSRM.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadWarehouses()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#059669] hover:text-[#059669]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Peta</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#E11D48]/30 bg-rose-50 px-4 py-3 text-xs font-medium text-[#E11D48]">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-[#059669]/30 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#059669]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <WarehouseMap3D
        warehouses={warehouses}
        activeRoute={activeRoute}
        heightClass="h-[460px]"
        onSelectWarehouse={(w) => setSelectedKode(w.kode)}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Panel Simulasi & Eksekusi Mutasi */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Route className="h-4 w-4 text-[#059669]" />
            <h2 className="text-sm font-bold text-[#0F172A]">Simulasi &amp; Eksekusi Mutasi</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Gudang Tujuan (Butuh Stok)
              </label>
              <select
                value={selectedKode}
                onChange={(e) => setSelectedKode(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
              >
                {warehouses.map((g) => (
                  <option key={g.kode} value={g.kode}>
                    {g.kode} — {g.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Produk</label>
                <select
                  value={selectedProduk}
                  onChange={(e) => setSelectedProduk(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
                >
                  {produkOptions.map((s) => (
                    <option key={s.kode_produk} value={s.kode_produk}>
                      {s.kode_produk} (Stok {s.qty})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Qty Dibutuhkan</label>
                <input
                  type="number"
                  min={1}
                  value={qtyButuh}
                  onChange={(e) => setQtyButuh(Math.max(1, Number(e.target.value)))}
                  className="font-num w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCekRekomendasi()}
              className="w-full rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Cek Rute Mutasi Haversine &amp; OSRM
            </button>
          </div>

          {rekomendasi && (
            <div className="border-t border-[#E2E8F0] pt-3 space-y-2.5 text-xs">
              {!rekomendasi.perlu_mutasi ? (
                <div className="rounded-lg border border-[#059669]/30 bg-emerald-50 p-3 font-medium text-[#059669]">
                  Stok di <span className="font-num font-bold">{selectedKode}</span> sudah mencukupi. Tidak perlu mutasi.
                </div>
              ) : rekomendasi.kandidat.length === 0 ? (
                <div className="rounded-lg border border-[#E11D48]/30 bg-rose-50 p-3 font-medium text-[#E11D48]">
                  Kekurangan <span className="font-num font-bold">{rekomendasi.kekurangan}</span> unit, namun tidak ada gudang lain yang stoknya cukup.
                </div>
              ) : (
                <>
                  <div className="text-slate-600">
                    Kekurangan:{' '}
                    <span className="font-num font-bold text-[#E11D48]">
                      {rekomendasi.kekurangan} unit
                    </span>
                  </div>
                  {rekomendasi.kandidat.map((k) => {
                    const fromW = warehouses.find((w) => w.kode === k.kode_gudang)
                    return (
                      <div
                        key={k.kode_gudang}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                      >
                        <div>
                          <div className="font-bold text-[#0F172A]">
                            {k.nama} (<span className="font-num">{k.kode_gudang}</span>)
                          </div>
                          <div className="font-num text-[11px] text-slate-500">
                            {formatKm(k.jarak_km)} · Tersedia {formatNumber(k.stok_tersedia)} unit
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {fromW && selectedWarehouse && (
                            <button
                              type="button"
                              onClick={() => setActiveRoute({ from: fromW, to: selectedWarehouse })}
                              className="rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#059669]"
                            >
                              Lihat Rute
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => void handleEksekusi(k.kode_gudang, rekomendasi.kekurangan)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <span>Eksekusi</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </>
              )}
            </div>
          )}
        </div>

        {/* Tabel Stok per Gudang */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Inventori {selectedWarehouse?.nama ?? '-'}
              </h2>
              <p className="font-num text-xs text-slate-500">
                {selectedWarehouse?.kode} · Total {formatNumber(selectedWarehouse?.total_stok ?? 0)} unit
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-slate-500">
                  <th className="py-2 font-semibold">Kode</th>
                  <th className="py-2 font-semibold">Nama Produk</th>
                  <th className="py-2 text-right font-semibold">Stok</th>
                  <th className="py-2 text-right font-semibold">Reorder Point</th>
                  <th className="py-2 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {(selectedWarehouse?.stok_produk ?? []).map((item) => (
                  <tr key={item.kode_produk} className="hover:bg-[#F8FAFC]">
                    <td className="font-num py-2 text-slate-600">{item.kode_produk}</td>
                    <td className="py-2 font-medium text-[#0F172A]">{item.nama_produk}</td>
                    <td className="font-num py-2 text-right font-bold text-[#0F172A]">
                      {formatNumber(item.qty)}
                    </td>
                    <td className="font-num py-2 text-right text-slate-500">
                      {formatNumber(item.reorder_point)}
                    </td>
                    <td className="py-2 text-right">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          item.status_stok === 'kosong'
                            ? 'bg-rose-100 text-[#E11D48]'
                            : item.status_stok === 'menipis'
                              ? 'bg-amber-100 text-[#D97706]'
                              : 'bg-emerald-50 text-[#059669]'
                        }`}
                      >
                        {item.status_stok}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
