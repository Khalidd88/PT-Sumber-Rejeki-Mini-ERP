import { useEffect, useState, type FormEvent } from 'react'
import { Award, CheckCircle2, CreditCard, RefreshCw, RotateCcw, X } from 'lucide-react'
import { api, extractErrorMessage } from '../lib/api'
import { formatNumber, formatRupiah } from '../lib/format'
import type {
  GudangOut,
  KomisiResponse,
  PiutangOut,
  TransaksiDetailItemOut,
} from '../types/api'

export function FinancePage() {
  const [piutang, setPiutang] = useState<PiutangOut[]>([])
  const [komisi, setKomisi] = useState<KomisiResponse | null>(null)
  const [gudangList, setGudangList] = useState<GudangOut[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Modal Catat Bayar
  const [bayarTarget, setBayarTarget] = useState<PiutangOut | null>(null)
  const [jumlahBayar, setJumlahBayar] = useState('')
  const [savingBayar, setSavingBayar] = useState(false)

  // Modal Retur
  const [returTarget, setReturTarget] = useState<PiutangOut | null>(null)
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
      const [pRes, kRes, gRes] = await Promise.all([
        api.getPiutang(),
        api.getKomisi(),
        api.getGudang(),
      ])
      setPiutang(pRes)
      setKomisi(kRes)
      setGudangList(gRes)
      if (gRes.length > 0) setReturGudang(gRes[0].kode)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const openReturModal = async (row: PiutangOut) => {
    setReturTarget(row)
    setReturItems([])
    setReturProduk('')
    setReturQty(1)
    setLoadingReturItems(true)
    setError(null)
    try {
      const detail = await api.getTransaksiDetail(row.no_trx)
      setReturItems(detail.items)
      if (detail.kode_gudang) setReturGudang(detail.kode_gudang)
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
  }, [])

  const handleSubmitBayar = async (e: FormEvent) => {
    e.preventDefault()
    if (!bayarTarget) return
    const amount = Number(jumlahBayar)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Jumlah bayar harus lebih dari 0.')
      return
    }
    setSavingBayar(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const res = await api.bayarPiutang(bayarTarget.no_trx, { jumlah_bayar: amount })
      setBayarTarget(null)
      setJumlahBayar('')
      await loadData()
      setSuccessMsg(
        `Pembayaran ${res.no_trx} dicatat. Status: ${res.status}, Sisa piutang: ${formatRupiah(res.sisa_piutang)}.`,
      )
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setSavingBayar(false)
    }
  }

  const handleSubmitRetur = async (e: FormEvent) => {
    e.preventDefault()
    if (!returTarget) return
    setSavingRetur(true)
    setError(null)
    setSuccessMsg(null)
    try {
      const res = await api.prosesRetur({
        no_trx: returTarget.no_trx,
        kode_gudang: returGudang,
        kode_produk: returProduk,
        qty_retur: returQty,
      })
      setReturTarget(null)
      await loadData()
      setSuccessMsg(
        `Retur ${res.qty_retur} unit ${res.kode_produk} (${res.no_trx}) memotong tagihan sebesar ${formatRupiah(res.nilai_retur)} dan mengembalikan stok ke ${returGudang}.`,
      )
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setSavingRetur(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
            Piutang, Retur &amp; Komisi Salesman
          </h1>
          <p className="text-xs text-slate-500">
            Pantau umur piutang (termin 30 hari), catat pembayaran parsial/lunas, proses retur barang, dan komisi 2% transaksi lunas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#059669] hover:text-[#059669]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Tabel Umur Piutang */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Daftar Umur Piutang Aktif</h2>
              <p className="text-xs text-slate-500">
                Menampilkan transaksi kredit yang masih memiliki sisa tagihan
              </p>
            </div>
            <span className="font-num rounded bg-amber-50 px-2.5 py-1 text-xs font-bold text-[#D97706]">
              {piutang.length} tagihan
            </span>
          </div>

          {loading ? (
            <div className="h-40 animate-pulse rounded-lg bg-slate-100" />
          ) : piutang.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#E2E8F0] py-10 text-center text-xs text-slate-500">
              Seluruh tagihan piutang telah lunas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-slate-500">
                    <th className="py-2 font-semibold">No. Trx</th>
                    <th className="py-2 font-semibold">Pelanggan</th>
                    <th className="py-2 text-right font-semibold">Sisa Piutang</th>
                    <th className="py-2 text-right font-semibold">Umur / Telat</th>
                    <th className="py-2 text-center font-semibold">Kategori</th>
                    <th className="py-2 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {piutang.map((row) => (
                    <tr key={row.no_trx} className="hover:bg-[#F8FAFC]">
                      <td className="font-num py-2.5 font-semibold text-[#0F172A]">{row.no_trx}</td>
                      <td className="py-2.5 font-medium text-slate-700">{row.nama_pelanggan}</td>
                      <td className="font-num py-2.5 text-right font-bold text-[#D97706]">
                        {formatRupiah(row.sisa_piutang)}
                      </td>
                      <td className="font-num py-2.5 text-right text-slate-600">
                        {formatNumber(row.umur_hari)} hr
                        {row.hari_telat > 0 && (
                          <span className="ml-1 text-[#E11D48]">(+{row.hari_telat} telat)</span>
                        )}
                      </td>
                      <td className="py-2.5 text-center">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            row.hari_telat > 0
                              ? 'bg-rose-100 text-[#E11D48]'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {row.kategori}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setBayarTarget(row)
                              setJumlahBayar(String(row.sisa_piutang))
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#059669] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CreditCard className="h-3 w-3" />
                            <span>Bayar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void openReturModal(row)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#D97706] hover:text-[#D97706]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Retur</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Leaderboard Komisi Salesman */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#059669]" />
              <h2 className="text-sm font-bold text-[#0F172A]">Komisi Salesman (2%)</h2>
            </div>
          </div>

          <div className="mb-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div className="text-[11px] font-semibold uppercase text-slate-500">
              Total Komisi Lunas
            </div>
            <div className="font-num mt-1 text-2xl font-bold text-[#059669]">
              {formatRupiah(komisi?.total_komisi ?? 0)}
            </div>
          </div>

          {komisi && komisi.rincian.length > 0 ? (
            <div className="divide-y divide-[#E2E8F0]">
              {komisi.rincian.map((item, idx) => (
                <div key={item.salesman} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="font-num flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-[11px] font-bold text-[#059669]">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-[#0F172A]">{item.salesman}</span>
                  </div>
                  <span className="font-num font-bold text-[#059669]">
                    {formatRupiah(item.komisi)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">
              Belum ada transaksi berstatus Lunas untuk perhitungan komisi.
            </div>
          )}
        </div>
      </div>

      {/* Modal Catat Bayar */}
      {bayarTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleSubmitBayar}
            className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Catat Pembayaran Piutang</h3>
                <p className="font-num text-xs text-slate-500">
                  {bayarTarget.no_trx} · {bayarTarget.nama_pelanggan}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBayarTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <span className="text-slate-500">Sisa piutang saat ini: </span>
              <span className="font-num font-bold text-[#D97706]">
                {formatRupiah(bayarTarget.sisa_piutang)}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Jumlah Bayar (Rp)
              </label>
              <input
                type="number"
                min={1}
                max={bayarTarget.sisa_piutang}
                step="any"
                value={jumlahBayar}
                onChange={(e) => setJumlahBayar(e.target.value)}
                className="font-num w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
              />
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setJumlahBayar(String(Math.round(bayarTarget.sisa_piutang / 2)))}
                  className="rounded border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#059669]"
                >
                  Bayar 50% (Parsial)
                </button>
                <button
                  type="button"
                  onClick={() => setJumlahBayar(String(bayarTarget.sisa_piutang))}
                  className="rounded border border-[#E2E8F0] px-2 py-1 text-[11px] font-semibold text-[#059669] hover:border-[#059669]"
                >
                  Lunasi 100%
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBayarTarget(null)}
                className="rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingBayar}
                className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingBayar ? 'Menyimpan...' : 'Simpan Pembayaran'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Retur */}
      {returTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleSubmitRetur}
            className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Proses Retur Penjualan</h3>
                <p className="font-num text-xs text-slate-500">
                  {returTarget.no_trx} · {returTarget.nama_pelanggan}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Gudang Penerima Retur
                </label>
                <select
                  value={returGudang}
                  onChange={(e) => setReturGudang(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
                >
                  {gudangList.map((g) => (
                    <option key={g.kode} value={g.kode}>
                      {g.kode} — {g.nama}
                    </option>
                  ))}
                </select>
              </div>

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
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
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
                  className="font-num w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-semibold text-[#0F172A] outline-none focus:border-[#059669]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReturTarget(null)}
                className="rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-xs font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingRetur}
                className="rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {savingRetur ? 'Memproses...' : 'Konfirmasi Retur'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
