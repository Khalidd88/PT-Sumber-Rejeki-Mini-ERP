import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { WarehouseMap3D, type ActiveMutationRoute } from '../components/WarehouseMap3D'
import { api, extractErrorMessage } from '../lib/api'
import { formatKm, formatNumber, formatPercent, formatRupiah } from '../lib/format'
import type {
  GudangMapStatus,
  MutasiRekomendasiResponse,
  PelangganOut,
  ProdukOut,
  TransaksiOut,
} from '../types/api'

interface CartItem {
  kode: string
  qty: number
}

const SALESMEN = ['Budi', 'Sari', 'Andi', 'Admin']

export function SmartPosPage() {
  const [produkList, setProdukList] = useState<ProdukOut[]>([])
  const [pelangganList, setPelangganList] = useState<PelangganOut[]>([])
  const [warehouses, setWarehouses] = useState<GudangMapStatus[]>([])
  const [selectedGudang, setSelectedGudang] = useState('GDG-JKT')
  const [selectedPelanggan, setSelectedPelanggan] = useState('PLG-03')
  const [salesman, setSalesman] = useState('Budi')
  const [cart, setCart] = useState<CartItem[]>([])
  const [simulasi, setSimulasi] = useState<TransaksiOut | null>(null)
  const [loading, setLoading] = useState(true)
  const [simLoading, setSimLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Modal Rekomendasi Mutasi 3D
  const [mutasiModal, setMutasiModal] = useState<{
    kode_produk: string
    nama_produk: string
    qty_dibutuhkan: number
    rekomendasi: MutasiRekomendasiResponse
  } | null>(null)
  const [mutasiExecuting, setMutasiExecuting] = useState(false)

  const loadMaster = async () => {
    setLoading(true)
    setError(null)
    try {
      const [pRes, plgRes, gRes] = await Promise.all([
        api.getProduk(),
        api.getPelanggan(),
        api.getGudangMapStatus(),
      ])
      setProdukList(pRes)
      setPelangganList(plgRes)
      setWarehouses(gRes)
      if (gRes.length > 0 && !gRes.some((g) => g.kode === selectedGudang)) {
        setSelectedGudang(gRes[0].kode)
      }
      if (plgRes.length > 0 && !plgRes.some((p) => p.id === selectedPelanggan)) {
        setSelectedPelanggan(plgRes[0].id)
      }
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadMaster()
  }, [])

  const currentWarehouse = useMemo(
    () => warehouses.find((w) => w.kode === selectedGudang) ?? null,
    [warehouses, selectedGudang],
  )

  const currentPelanggan = useMemo(
    () => pelangganList.find((p) => p.id === selectedPelanggan) ?? null,
    [pelangganList, selectedPelanggan],
  )

  const stokByProduk = useMemo(() => {
    const map: Record<string, number> = {}
    currentWarehouse?.stok_produk.forEach((s) => {
      map[s.kode_produk] = s.qty
    })
    return map
  }, [currentWarehouse])

  const totalUnits = useMemo(() => cart.reduce((acc, i) => acc + i.qty, 0), [cart])

  const shortageItems = useMemo(
    () =>
      cart.filter((item) => item.qty > (stokByProduk[item.kode] ?? 0)),
    [cart, stokByProduk],
  )

  // Live simulation call whenever cart / pelanggan / salesman changes
  useEffect(() => {
    if (cart.length === 0 || !selectedPelanggan) {
      setSimulasi(null)
      return
    }
    let cancelled = false
    setSimLoading(true)
    api
      .simulasiTransaksi({
        id_pelanggan: selectedPelanggan,
        kode_gudang: selectedGudang,
        items: cart,
        salesman,
      })
      .then((res) => {
        if (!cancelled) setSimulasi(res)
      })
      .catch((err) => {
        if (!cancelled) setError(extractErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setSimLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [cart, selectedPelanggan, selectedGudang, salesman])

  const updateCartQty = (kode: string, nextQty: number) => {
    setSuccessMsg(null)
    setCart((prev) => {
      if (nextQty <= 0) return prev.filter((i) => i.kode !== kode)
      const exists = prev.some((i) => i.kode === kode)
      if (!exists) return [...prev, { kode, qty: nextQty }]
      return prev.map((i) => (i.kode === kode ? { ...i, qty: nextQty } : i))
    })
  }

  const openMutasiRekomendasi = async (kodeProduk: string, qtyDibutuhkan: number) => {
    setError(null)
    try {
      const rek = await api.rekomendasiMutasi({
        kode_gudang_asal: selectedGudang,
        kode_produk: kodeProduk,
        qty_dibutuhkan: qtyDibutuhkan,
      })
      const prod = produkList.find((p) => p.kode === kodeProduk)
      setMutasiModal({
        kode_produk: kodeProduk,
        nama_produk: prod?.nama ?? kodeProduk,
        qty_dibutuhkan: qtyDibutuhkan,
        rekomendasi: rek,
      })
    } catch (err) {
      setError(extractErrorMessage(err))
    }
  }

  const handleExecuteMutasi = async (kodeSumber: string, qty: number) => {
    if (!mutasiModal) return
    setMutasiExecuting(true)
    setError(null)
    try {
      await api.eksekusiMutasi({
        kode_asal: kodeSumber,
        kode_tujuan: selectedGudang,
        kode_produk: mutasiModal.kode_produk,
        qty,
      })
      const updatedMap = await api.getGudangMapStatus()
      setWarehouses(updatedMap)
      setMutasiModal(null)
      setSuccessMsg(
        `Mutasi ${qty} unit ${mutasiModal.kode_produk} dari ${kodeSumber} ke ${selectedGudang} selesai.`,
      )
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setMutasiExecuting(false)
    }
  }

  const handleCheckout = async () => {
    if (cart.length === 0) return
    if (shortageItems.length > 0) {
      const first = shortageItems[0]
      await openMutasiRekomendasi(first.kode, first.qty)
      return
    }
    setSubmitting(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const created = await api.buatTransaksi({
        id_pelanggan: selectedPelanggan,
        kode_gudang: selectedGudang,
        items: cart,
        salesman,
      })
      setCart([])
      setSimulasi(null)
      const updatedMap = await api.getGudangMapStatus()
      setWarehouses(updatedMap)
      setSuccessMsg(
        `Transaksi ${created.no_trx} berhasil dicatat (${created.status}) senilai ${formatRupiah(created.total)}.`,
      )
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const modalRoute: ActiveMutationRoute | null = useMemo(() => {
    if (!mutasiModal || !currentWarehouse || mutasiModal.rekomendasi.kandidat.length === 0) {
      return null
    }
    const best = mutasiModal.rekomendasi.kandidat[0]
    const fromW = warehouses.find((w) => w.kode === best.kode_gudang)
    if (!fromW) return null
    return { from: fromW, to: currentWarehouse }
  }, [mutasiModal, currentWarehouse, warehouses])

  const progressTo100 = Math.min(100, Math.round((totalUnits / 100) * 100))
  const progressTo500 = Math.min(100, Math.round((totalUnits / 500) * 100))

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Smart POS Split-Screen</h1>
        <p className="text-xs text-slate-500">
          Kalkulasi harga bertingkat (Ritel 100% / Grosir 95% / Distributor 90%), diskon volume otomatis, cek kredit, dan rekomendasi mutasi 3D.
        </p>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* KIRI: Pemilih Gudang/Pelanggan + Katalog */}
        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Gudang Asal
              </label>
              <select
                value={selectedGudang}
                onChange={(e) => setSelectedGudang(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
              >
                {warehouses.map((g) => (
                  <option key={g.kode} value={g.kode}>
                    {g.kode} — {g.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Pelanggan
              </label>
              <select
                value={selectedPelanggan}
                onChange={(e) => setSelectedPelanggan(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
              >
                {pelangganList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama} ({p.tipe})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Salesman
              </label>
              <select
                value={salesman}
                onChange={(e) => setSalesman(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
              >
                {SALESMEN.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {produkList.map((p) => {
                const stok = stokByProduk[p.kode] ?? 0
                const inCart = cart.find((c) => c.kode === p.kode)?.qty ?? 0
                const isShort = inCart > stok
                return (
                  <div
                    key={p.kode}
                    className={`rounded-xl border bg-white p-4 transition-colors ${
                      isShort
                        ? 'border-[#E11D48]/60 bg-rose-50/20'
                        : inCart > 0
                          ? 'border-[#059669]'
                          : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-num text-[11px] font-semibold text-slate-500">
                          {p.kode}
                        </span>
                        <h3 className="text-sm font-bold text-[#0F172A]">{p.nama}</h3>
                      </div>
                      <span
                        className={`font-num rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                          stok === 0
                            ? 'bg-rose-100 text-[#E11D48]'
                            : stok <= p.reorder_point
                              ? 'bg-amber-100 text-[#D97706]'
                              : 'bg-emerald-50 text-[#059669]'
                        }`}
                      >
                        Stok: {formatNumber(stok)}
                      </span>
                    </div>

                    <div className="mt-2 flex items-baseline justify-between">
                      <div className="font-num text-sm font-bold text-[#0F172A]">
                        {formatRupiah(p.harga_ritel)}
                        <span className="font-sans text-[10px] font-normal text-slate-500">
                          {' '}
                          / ritel
                        </span>
                      </div>
                      <span className="font-num text-[11px] text-slate-500">
                        ROP: {p.reorder_point}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateCartQty(p.kode, Math.max(0, inCart - 10))}
                          className="rounded-md border border-[#E2E8F0] p-1 text-slate-600 hover:bg-slate-50"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={inCart}
                          onChange={(e) => updateCartQty(p.kode, Math.max(0, Number(e.target.value)))}
                          className="font-num w-16 rounded-md border border-[#E2E8F0] py-1 text-center text-xs font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartQty(p.kode, inCart + 10)}
                          className="rounded-md border border-[#E2E8F0] p-1 text-slate-600 hover:bg-slate-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isShort ? (
                        <button
                          type="button"
                          onClick={() => void openMutasiRekomendasi(p.kode, inCart)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#D97706] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                        >
                          <Truck className="h-3 w-3" />
                          <span>Mutasi 3D</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateCartQty(p.kode, inCart + 20)}
                          className="rounded-md border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#059669] hover:text-[#059669]"
                        >
                          +20 unit
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* KANAN: Struk Live & Simulasi */}
        <div className="lg:col-span-5">
          <div className="sticky top-6 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-[#059669]" />
                <h2 className="text-sm font-bold text-[#0F172A]">Struk Simulasi Live</h2>
              </div>
              {currentPelanggan && (
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  Level: {currentPelanggan.tipe}
                </span>
              )}
            </div>

            {/* Progress Bar Diskon Volume */}
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Target Diskon Volume</span>
                <span className="font-num font-bold text-[#059669]">
                  {formatNumber(totalUnits)} unit
                </span>
              </div>
              <div className="space-y-1.5">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Tier 1 (&gt;= 100 unit · Diskon 5%)</span>
                    <span className="font-num">{progressTo100}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-[#059669] transition-all"
                      style={{ width: `${progressTo100}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Tier 2 (&gt;= 500 unit · Diskon 8%)</span>
                    <span className="font-num">{progressTo500}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-[#059669] transition-all"
                      style={{ width: `${progressTo500}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Peringatan Batas Kredit */}
            {simulasi?.peringatan_kredit && (
              <div className="flex items-start gap-2 rounded-lg border border-[#E11D48]/40 bg-rose-50 p-3 text-xs font-semibold text-[#E11D48]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div>Peringatan Batas Kredit</div>
                  <div className="font-normal">{simulasi.peringatan_kredit}</div>
                </div>
              </div>
            )}

            {/* Peringatan Stok Kurang */}
            {shortageItems.length > 0 && (
              <div className="flex items-start justify-between gap-2 rounded-lg border border-[#D97706]/40 bg-amber-50 p-3 text-xs text-[#D97706]">
                <div>
                  <div className="font-bold">Stok di {selectedGudang} Tidak Cukup</div>
                  <div>
                    {shortageItems.length} item melebihi saldo stok. Gunakan rekomendasi mutasi 3D.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void openMutasiRekomendasi(shortageItems[0].kode, shortageItems[0].qty)
                  }
                  className="shrink-0 rounded-md bg-[#D97706] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700"
                >
                  Cari Gudang
                </button>
              </div>
            )}

            {/* Rincian Item */}
            {cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Tambahkan produk dari katalog di sebelah kiri untuk melihat simulasi harga.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="max-h-56 overflow-y-auto divide-y divide-[#E2E8F0]">
                  {(simulasi?.detail ?? []).map((d) => (
                    <div key={d.kode} className="flex items-center justify-between py-2 text-xs">
                      <div className="min-w-0 pr-2">
                        <div className="truncate font-semibold text-[#0F172A]">{d.nama}</div>
                        <div className="font-num text-[11px] text-slate-500">
                          {d.qty} x {formatRupiah(d.harga_netto)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-num font-semibold text-[#0F172A]">
                          {formatRupiah(d.subtotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(d.kode, 0)}
                          className="text-slate-400 hover:text-[#E11D48]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal (Level {simulasi?.tipe_pelanggan ?? '-'})</span>
                    <span className="font-num">{formatRupiah(simulasi?.subtotal ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-[#059669]">
                    <span>
                      Diskon Volume ({formatPercent((simulasi?.diskon_persen ?? 0) * 100)})
                    </span>
                    <span className="font-num">-{formatRupiah(simulasi?.nilai_diskon ?? 0)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-bold text-[#0F172A]">
                    <span>Total Tagihan</span>
                    <span className="font-num text-base text-[#059669]">
                      {simLoading ? '...' : formatRupiah(simulasi?.total ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Status &amp; Termin</span>
                    <span className="font-num">
                      {simulasi?.status ?? '-'} (Jatuh tempo: {simulasi?.jatuh_tempo ?? '-'})
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting || simLoading}
                  onClick={() => void handleCheckout()}
                  className="w-full rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting
                    ? 'Menyimpan Transaksi...'
                    : shortageItems.length > 0
                      ? 'Stok Kurang — Buka Rekomendasi Mutasi 3D'
                      : 'Checkout & Simpan Transaksi'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL REKOMENDASI MUTASI 3D */}
      {mutasiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">
                  Rekomendasi Mutasi 3D (Haversine + OSRM)
                </h3>
                <p className="text-xs text-slate-500">
                  Produk <span className="font-num font-semibold">{mutasiModal.kode_produk}</span> (
                  {mutasiModal.nama_produk}) di{' '}
                  <span className="font-num font-semibold">{selectedGudang}</span> kurang{' '}
                  <span className="font-num font-bold text-[#E11D48]">
                    {mutasiModal.rekomendasi.kekurangan} unit
                  </span>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMutasiModal(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <WarehouseMap3D
              warehouses={warehouses}
              activeRoute={modalRoute}
              heightClass="h-[260px]"
            />

            {mutasiModal.rekomendasi.kandidat.length === 0 ? (
              <div className="rounded-lg border border-[#E11D48]/30 bg-rose-50 p-3 text-xs font-medium text-[#E11D48]">
                Tidak ada gudang lain yang memiliki stok cukup untuk menutupi kekurangan{' '}
                {mutasiModal.rekomendasi.kekurangan} unit.
              </div>
            ) : (
              <div className="space-y-2">
                {mutasiModal.rekomendasi.kandidat.map((k, idx) => (
                  <div
                    key={k.kode_gudang}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#0F172A]">
                        {idx === 0 && (
                          <span className="mr-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-[#059669]">
                            TERDEKAT
                          </span>
                        )}
                        {k.nama} (<span className="font-num">{k.kode_gudang}</span>)
                      </div>
                      <div className="font-num mt-0.5 text-[11px] text-slate-500">
                        Jarak Haversine: {formatKm(k.jarak_km)} · Stok tersedia:{' '}
                        {formatNumber(k.stok_tersedia)} unit
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={mutasiExecuting}
                      onClick={() =>
                        void handleExecuteMutasi(k.kode_gudang, mutasiModal.rekomendasi.kekurangan)
                      }
                      className="rounded-md bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {mutasiExecuting
                        ? 'Memindahkan...'
                        : `Mutasi ${mutasiModal.rekomendasi.kekurangan} Unit`}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
