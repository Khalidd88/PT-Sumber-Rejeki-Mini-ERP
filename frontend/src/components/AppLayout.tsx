import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  ShoppingCart,
  Store,
  Wallet,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const INTERNAL_NAV = [
  { to: '/', label: 'Command Center', icon: LayoutDashboard, end: true },
  { to: '/pos', label: 'Smart POS', icon: ShoppingCart, end: false },
  { to: '/peta', label: 'Peta 3D Gudang', icon: MapIcon, end: false },
  { to: '/keuangan', label: 'Piutang & Komisi', icon: Wallet, end: false },
  { to: '/verifikasi', label: 'Verifikasi Sistem', icon: CheckCircle2, end: false },
]

const MITRA_NAV = [{ to: '/mitra', label: 'Portal Mitra B2B', icon: Store, end: true }]

export function AppLayout() {
  const { user, switching, quickSwitchRole, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) return null

  const navItems = user.role === 'INTERNAL' ? INTERNAL_NAV : MITRA_NAV

  const handleSwitch = async () => {
    const target = user.role === 'INTERNAL' ? 'MITRA' : 'INTERNAL'
    await quickSwitchRole(target)
    navigate(target === 'INTERNAL' ? '/' : '/mitra', { replace: true })
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-[#E2E8F0] bg-white">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#059669] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-[#0F172A]">
                PT Sumber Rejeki
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                {user.role === 'INTERNAL' ? 'Mini-ERP Internal' : 'Portal Order B2B'}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-50 text-[#059669]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="border-t border-[#E2E8F0] p-3 space-y-2.5">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Akun Aktif
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  user.role === 'INTERNAL'
                    ? 'bg-emerald-100 text-[#059669]'
                    : 'bg-amber-100 text-[#D97706]'
                }`}
              >
                {user.role}
              </span>
            </div>
            <div className="mt-1 truncate text-xs font-semibold text-[#0F172A]">{user.nama}</div>
            {user.id_pelanggan && (
              <div className="font-num text-[11px] text-slate-500">ID: {user.id_pelanggan}</div>
            )}
            <button
              type="button"
              onClick={handleSwitch}
              disabled={switching}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#059669] hover:text-[#059669] disabled:opacity-50"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>
                {switching
                  ? 'Mengalihkan...'
                  : user.role === 'INTERNAL'
                    ? 'Switch ke Portal Mitra'
                    : 'Switch ke Portal Internal'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-[#E11D48]/40 hover:bg-rose-50 hover:text-[#E11D48]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto px-6 py-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
