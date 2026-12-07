import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api, extractErrorMessage } from '../lib/api'
import { formatNumber, formatPercent, formatRupiah } from '../lib/format'
import type {
  GudangMapStatus,
  PelangganOut,
  PiutangOut,
  ProdukOut,
  TransaksiDetailItemOut,
  TransaksiOut,
} from '../types/api'

export function MitraPortalPage() {
  const { user } = useAuth()
  const mitraId = user?.id_pelanggan || 'PLG-03'

  const [pelanggan, setPelanggan] = useState<PelangganOut | null>(null)
  const [produkList, setProdukList] = useState<ProdukOut[]>([])
  const [warehouses, setWarehouses] = useState<GudangMapStatus[]>([])
  const [piutangList, setPiutangList] = useState<PiutangOut[]>([])
  const [selectedGudang, setSelectedGudang] = useState('GDG-BKS')
  const [cart, setCart] = useState<{ kode: string; qty: number }[]>([])
  const [simulasi, setSimulasi] = useState<TransaksiOut | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [returTrx, setReturTrx] = useState<PiutangOut | null>(null)
  const [returItems, setReturItems] = useState<TransaksiDetailItemOut[]>([])
  const [loadingReturItems, setLoadingReturItems] = useState(false)
  const [returGudang, setReturGudang] = useState('GDG-JKT')
  const [returProduk, setReturProduk] = useState('')
  const [returQty, setReturQty] = useState(1)
  const [savingRetur, setSavingRetur] = useState(false)

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [plgRes, prdRes, gRes, piutRes] = await Promise.all([
        api.getPelanggan(),
        api.getProduk(),
        api.getGudangMapStatus(),
        api.getPiutang(),
      ])
      const me = plgRes.find((p) => p.id === mitraId) ?? plgRes[0] ?? null
      setPelanggan(me)
      setProdukList(prdRes)
      setWarehouses(gRes)
      setPiutangList(piutRes.filter((r) => r.id_pelanggan === mitraId))
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const openReturModal = async (row: PiutangOut) => {
    setReturTrx(row)
    setReturItems([])
    setReturProduk('')
    setReturQty(1)
    setLoadingReturItems(true)
    setError(null)
    try {
      const detail = await api.getTransaksiDetail(row.no_trx)
      setReturItems(detail.items)
      setReturGudang(detail.kode_gudang || selectedGudang)
      const firstAvail = detail.items.find((i) => i.qty - i.qty_retur > 0) ?? detail.items[0]
      if (firstAvail) {
        setReturProduk(firstAvail.kode_produk)
        setReturQty(1)
      }
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoadingReturItems(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [mitraId])

  const stokByProduk = useMemo(() => {
    const map: Record<string, number> = {}
    const w = warehouses.find((g) => g.kode === selectedGudang)
    w?.stok_produk.forEach((s) => {
      map[s.kode_produk] = s.qty
    })
    return map
  }, [warehouses, selectedGudang])

  useEffect(() => {
    if (cart.length === 0 || !pelanggan) {
      setSimulasi(null)
      return
    }
    let cancelled = false
    api
      .simulasiTransaksi({
        id_pelanggan: pelanggan.id,
        kode_gudang: selectedGudang,
        items: cart,
        salesman: 'PORTAL_MITRA',
        nama_sales: 'PORTAL_MITRA',
      })
      .then((res) => {
        if (!cancelled) setSimulasi(res)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [cart, pelanggan, selectedGudang])

  const updateQty = (kode: string, nextQty: number) => {
    setSuccessMsg(null)
    setCart((prev) => {
      if (nextQty <= 0) return prev.filter((i) => i.kode !== kode)
      if (!prev.some((i) => i.kode === kode)) return [...prev, { kode, qty: nextQty }]
      return prev.map((i) => (i.kode === kode ? { ...i, qty: nextQty } : i))
    })
  }

  const handleCheckout = async () => {
    if (!pelanggan || cart.length === 0) return
    setSubmitting(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const trx = await api.buatTransaksi({
        id_pelanggan: pelanggan.id,
        kode_gudang: selectedGudang,
        items: cart,
        salesman: 'PORTAL_MITRA',
        nama_sales: 'PORTAL_MITRA',
      })
      setCart([])
      setSimulasi(null)
      await loadData()
      setSuccessMsg(
        `Pesanan ${trx.no_trx} berhasil dibuat senilai ${formatRupiah(trx.total)} (Jatuh tempo ${trx.jatuh_tempo}).`,
      )
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleAjukanRetur = async () => {
    if (!returTrx) return
    setSavingRetur(true)
    setError(null)
    try {
      const res = await api.prosesRetur({
        no_trx: returTrx.no_trx,
        kode_gudang: returGudang,
        kode_produk: returProduk,
        qty_retur: returQty,
      })
      setReturTrx(null)
      await loadData()
      setSuccessMsg(
        `Pengajuan retur ${res.qty_retur} unit ${res.kode_produk} disetujui. Tagihan dipotong ${formatRupiah(res.nilai_retur)}.`,
      )
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setSavingRetur(false)
    }
  }

  const piutangAktif = useMemo(
    () => piutangList.reduce((acc, r) => acc + r.sisa_piutang, 0),
    [piutangList],
  )
  const batasKredit = pelanggan?.batas_kredit ?? 0
  const sisaKredit = Math.max(0, batasKredit - piutangAktif)
  const rasioKredit = batasKredit > 0 ? Math.min(100, Math.round((piutangAktif / batasKredit) * 100)) : 0
  const multiplier =
    pelanggan?.tipe === 'Distributor' ? 0.9 : pelanggan?.tipe === 'Grosir' ? 0.95 : 1.0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-[#D97706]">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
              Portal Mitra B2B — {pelanggan?.nama ?? user?.nama}
            </h1>
            <p className="font-num text-xs text-slate-500">
              ID: {mitraId} · Level Harga: {pelanggan?.tipe ?? 'Distributor'} (
              {formatPercent(multiplier * 100)} harga ritel)
            </p>
          </div>
        </div>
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

      {/* Bar Sisa Batas Kredit */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sisa Batas Kredit (Termin 30 Hari)
            </div>
            <div className="font-num mt-1 text-2xl font-bold text-[#059669]">
              {formatRupiah(sisaKredit)}
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="text-slate-500">
              Terpakai:{' '}
              <span className="font-num font-bold text-[#D97706]">{formatRupiah(piutangAktif)}</span>
            </div>
            <div className="text-slate-500">
              Plafon:{' '}
              <span className="font-num font-semibold text-[#0F172A]">
                {formatRupiah(batasKredit)}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full transition-all ${
              rasioKredit > 85 ? 'bg-[#E11D48]' : rasioKredit > 60 ? 'bg-[#D97706]' : 'bg-[#059669]'
            }`}
            style={{ width: `${rasioKredit}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Katalog Harga Distributor */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
            <span className="text-xs font-bold text-[#0F172A]">Katalog Harga Khusus Mitra</span>
            <select
              value={selectedGudang}
              onChange={(e) => setSelectedGudang(e.target.value)}
              className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
            >
              {warehouses.map((g) => (
                <option key={g.kode} value={g.kode}>
                  Kirim dari: {g.kode} ({g.nama})
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-white border border-[#E2E8F0]" />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {produkList.map((p) => {
                const hargaMitra = Math.round(p.harga_ritel * multiplier)
                const stok = stokByProduk[p.kode] ?? 0
                const qty = cart.find((c) => c.kode === p.kode)?.qty ?? 0
                return (
                  <div
                    key={p.kode}
                    className={`rounded-xl border bg-white p-4 ${
                      qty > 0 ? 'border-[#059669]' : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-num text-[11px] text-slate-500">{p.kode}</span>
                        <h3 className="text-sm font-bold text-[#0F172A]">{p.nama}</h3>
                      </div>
                      <span className="font-num rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        Stok: {formatNumber(stok)}
                      </span>
                    </div>

                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="font-num text-sm font-bold text-[#059669]">
                        {formatRupiah(hargaMitra)}
                      </span>
                      <span className="font-num text-[11px] text-slate-400 line-through">
                        {formatRupiah(p.harga_ritel)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(p.kode, Math.max(0, qty - 10))}
                        className="rounded-md border border-[#E2E8F0] p-1 text-slate-600 hover:bg-slate-50"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={stok}
                        value={qty}
                        onChange={(e) =>
                          updateQty(p.kode, Math.min(stok, Math.max(0, Number(e.target.value))))
                        }
                        className="font-num w-16 rounded-md border border-[#E2E8F0] py-1 text-center text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => updateQty(p.kode, Math.min(stok, qty + 10))}
                        className="rounded-md border border-[#E2E8F0] p-1 text-slate-600 hover:bg-slate-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Keranjang Self-Order & Tagihan */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2.5">
              <ShoppingBag className="h-4 w-4 text-[#059669]" />
              <h2 className="text-sm font-bold text-[#0F172A]">Keranjang Self-Order</h2>
            </div>

            {simulasi?.peringatan_kredit && (
              <div className="flex items-start gap-2 rounded-lg border border-[#E11D48]/30 bg-rose-50 p-2.5 text-xs text-[#E11D48]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{simulasi.peringatan_kredit}</span>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Pilih produk di sebelah kiri untuk membuat pesanan B2B.
              </div>
            ) : (
              <>
                <div className="divide-y divide-[#E2E8F0] text-xs">
                  {(simulasi?.detail ?? []).map((d) => (
                    <div key={d.kode} className="flex justify-between py-1.5">
                      <span>
                        {d.nama} (<span className="font-num">{d.qty}</span>)
                      </span>
                      <span className="font-num font-semibold">{formatRupiah(d.subtotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#E2E8F0] pt-2.5 text-xs space-y-1">
                  <div className="flex justify-between text-[#059669]">
                    <span>Diskon Volume ({formatPercent((simulasi?.diskon_persen ?? 0) * 100)})</span>
                    <span className="font-num">-{formatRupiah(simulasi?.nilai_diskon ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-[#0F172A]">
                    <span>Total Pesanan</span>
                    <span className="font-num text-[#059669]">
                      {formatRupiah(simulasi?.total ?? 0)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCheckout()}
                  className="w-full rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? 'Memproses...' : 'Kirim Self-Order B2B'}
                </button>
              </>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <h2 className="mb-3 text-sm font-bold text-[#0F172A]">Riwayat Tagihan Aktif &amp; Retur</h2>
            {piutangList.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Tidak ada tagihan aktif saat ini.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] text-xs">
                {piutangList.map((row) => (
                  <div key={row.no_trx} className="flex items-center justify-between py-2.5">
                    <div>
                      <div className="font-num font-bold text-[#0F172A]">{row.no_trx}</div>
                      <div className="font-num text-[11px] text-slate-500">
                        Umur {row.umur_hari} hari · {row.kategori}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-num font-bold text-[#D97706]">
                        {formatRupiah(row.sisa_piutang)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void openReturModal(row)}
                        className="inline-flex items-center gap-1 rounded border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#D97706] hover:text-[#D97706]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Retur</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {returTrx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Ajukan Retur Barang</h3>
                <p className="font-num text-xs text-slate-500">{returTrx.no_trx}</p>
              </div>
              <button
                type="button"
                onClick={() => setReturTrx(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Produk dalam Transaksi
                </label>
                {loadingReturItems ? (
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-slate-500">
                    Memuat item transaksi...
                  </div>
                ) : (
                  <select
                    value={returProduk}
                    onChange={(e) => setReturProduk(e.target.value)}
                    disabled={returItems.length === 0}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-semibold"
                  >
                    {returItems.map((item) => {
                      const sisaRetur = item.qty - item.qty_retur
                      return (
                        <option
                          key={item.kode_produk}
                          value={item.kode_produk}
                          disabled={sisaRetur <= 0}
                        >
                          {item.kode_produk} — {item.nama_produk} (Bisa retur: {sisaRetur})
                        </option>
                      )
                    })}
                  </select>
                )}
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Jumlah Unit Retur</label>
                <input
                  type="number"
                  min={1}
                  max={
                    Math.max(
                      1,
                      (returItems.find((i) => i.kode_produk === returProduk)?.qty ?? 1) -
                        (returItems.find((i) => i.kode_produk === returProduk)?.qty_retur ?? 0),
                    )
                  }
                  value={returQty}
                  onChange={(e) => setReturQty(Math.max(1, Number(e.target.value)))}
                  className="font-num w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-semibold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturTrx(null)}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingRetur}
                onClick={() => void handleAjukanRetur()}
                className="rounded-lg bg-[#D97706] px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {savingRetur ? 'Mengirim...' : 'Kirim Retur'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
