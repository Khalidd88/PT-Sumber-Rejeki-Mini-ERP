import { useState } from 'react'
import { CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react'
import { api, extractErrorMessage } from '../lib/api'
import type { RunTestsResponse } from '../types/api'

export function VerificationPage() {
  const [result, setResult] = useState<RunTestsResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRunTests = async () => {
    setRunning(true)
    setError(null)
    try {
      const res = await api.runSystemTests()
      setResult(res)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
            System Verification (Live Test Runner)
          </h1>
          <p className="text-xs text-slate-500">
            Menjalankan suite pengujian Pure Python Core Engine (<span className="font-num">backend/data_uji.py</span>) langsung dari API untuk verifikasi F1–F6.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRunTests()}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{running ? 'Menjalankan Uji...' : 'Jalankan Uji Skenario PDF'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#E11D48]/30 bg-rose-50 px-4 py-3 text-xs font-medium text-[#E11D48]">
          {error}
        </div>
      )}

      {!result ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-white py-16 text-center">
          <ShieldCheck className="h-10 w-10 text-slate-300" />
          <div className="mt-3 text-sm font-bold text-[#0F172A]">Siap Menjalankan Verifikasi</div>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Klik tombol <strong>Jalankan Uji Skenario PDF</strong> untuk mengeksekusi seluruh assert fitur F1 hingga F6 secara langsung pada Core Engine.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Total Skenario</div>
              <div className="font-num mt-1 text-2xl font-bold text-[#0F172A]">{result.total}</div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Lulus (PASS)</div>
              <div className="font-num mt-1 text-2xl font-bold text-[#059669]">{result.passed}</div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <div className="text-xs font-semibold text-slate-500">Gagal (FAIL)</div>
              <div
                className={`font-num mt-1 text-2xl font-bold ${
                  result.failed > 0 ? 'text-[#E11D48]' : 'text-slate-400'
                }`}
              >
                {result.failed}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] uppercase text-slate-500">
                    <th className="py-2 font-semibold">Fitur</th>
                    <th className="py-2 font-semibold">Skenario Pengujian</th>
                    <th className="py-2 text-center font-semibold">Status</th>
                    <th className="py-2 font-semibold">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {result.results.map((r) => {
                    const isPass = r.status === 'PASS'
                    return (
                      <tr key={r.fitur} className="hover:bg-[#F8FAFC]">
                        <td className="font-num py-2.5 font-bold text-[#0F172A]">{r.fitur}</td>
                        <td className="py-2.5 font-medium text-slate-700">{r.skenario}</td>
                        <td className="py-2.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                              isPass
                                ? 'bg-emerald-50 text-[#059669]'
                                : 'bg-rose-100 text-[#E11D48]'
                            }`}
                          >
                            {isPass ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <XCircle className="h-3 w-3" />
                            )}
                            {r.status}
                          </span>
                        </td>
                        <td className="font-num py-2.5 text-slate-600">{r.detail}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
