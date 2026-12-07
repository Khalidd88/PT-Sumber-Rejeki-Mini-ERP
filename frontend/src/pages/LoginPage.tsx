import { useState, type FormEvent } from 'react'
import { Building2, Lock, ShieldCheck, Store, User } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { extractErrorMessage } from '../lib/api'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const performLogin = async (u: string, p: string) => {
    setError(null)
    setLoading(true)
    try {
      const res = await login(u, p)
      navigate(res.role === 'INTERNAL' ? '/' : '/mitra', { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password.trim()) {
      setError('Username dan password wajib diisi.')
      return
    }
    void performLogin(username.trim(), password.trim())
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#059669] text-white">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">PT Sumber Rejeki</h1>
            <p className="text-xs text-slate-500">
              Sistem Penjualan Distributor, Ritel &amp; Portal Order B2B
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-[#E11D48]/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-[#E11D48]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Username</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin atau distributor"
                className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#059669]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? 'Memverifikasi...' : 'Masuk ke Sistem'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E2E8F0] pt-5">
          <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Akses Demo 1-Klik
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void performLogin('admin', '123')}
              className="flex flex-col items-start rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left transition-colors hover:border-[#059669] hover:bg-emerald-50/40 disabled:opacity-50"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <ShieldCheck className="h-4 w-4 text-[#059669]" />
                <span>Portal Internal</span>
              </div>
              <div className="font-num mt-1 text-[11px] text-slate-500">admin / 123</div>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void performLogin('distributor', '123')}
              className="flex flex-col items-start rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-left transition-colors hover:border-[#D97706] hover:bg-amber-50/40 disabled:opacity-50"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Store className="h-4 w-4 text-[#D97706]" />
                <span>Portal Mitra B2B</span>
              </div>
              <div className="font-num mt-1 text-[11px] text-slate-500">
                distributor / 123 (PLG-03)
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
