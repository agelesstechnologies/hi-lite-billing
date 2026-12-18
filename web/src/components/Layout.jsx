import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import Logo from './Logo'

const NAV = [
  { to: '/', label: 'Dashboard', icon: 'M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z' },
  { to: '/customers', label: 'Customers', icon: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z' },
  { to: '/pos', label: 'New ride', icon: 'M12 5v14M5 12h14', roles: ['admin', 'manager', 'cashier'] },
  { to: '/bills', label: 'Bills', icon: 'M6 2h12v20l-3-2-3 2-3-2-3 2zM9 7h6M9 11h6M9 15h4' },
  { to: '/items', label: 'Items', icon: 'M4 7l8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10', roles: ['admin', 'manager'] },
  { to: '/reports', label: 'Reports', icon: 'M4 20V10M10 20V4M16 20v-8M22 20H2', roles: ['admin', 'manager'] },
  { to: '/users', label: 'Users', icon: 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8', roles: ['admin'] },
  { to: '/settings', label: 'Settings', icon: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z', roles: ['admin'] },
]

export const Icon = ({ d, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

const navCls = ({ isActive }) =>
  `flex items-center gap-3 rounded-[10px] px-3 py-2.5 font-semibold max-lg:p-3 ${
    isActive
      ? 'bg-orange/12 text-white shadow-[inset_3px_0_0_var(--color-orange)] [&_svg]:text-orange'
      : 'text-slate-300 hover:bg-white/4 hover:text-white'
  }`

export default function Layout() {
  const { user, logout, can, zones, zone, setZone, zoneName } = useAuth()
  const [open, setOpen] = useState(false)

  return (
    <div className="flex min-h-full">
      <aside
        className={`sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-line bg-linear-to-b from-sidebar to-bg max-xl:w-[220px] max-lg:fixed max-lg:left-0 max-lg:z-40 max-lg:h-dvh max-lg:w-[min(280px,84vw)] max-lg:transition-transform max-lg:duration-[220ms] ${
          open ? 'max-lg:shadow-[20px_0_60px_rgb(0_0_0/0.6)]' : 'max-lg:-translate-x-full'
        }`}
      >
        <div className="px-5 pt-6 pb-[22px]"><Logo height={58} /></div>
        <div className="px-3.5 pb-3.5">
          {user.role === 'cashier' ? (
            <div className="flex items-center gap-2 rounded-lg border border-orange/45 bg-orange/8 px-3 py-[9px] font-extrabold text-amber-200"><span className="size-2 rounded-full bg-orange shadow-[0_0_8px_var(--color-orange)]" />{zoneName(user.zone_id) || user.zone?.name || 'No zone'}</div>
          ) : (
            <select className="field field-sm border-orange/45 bg-orange/8 font-bold" aria-label="Zone" value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="">All zones</option>
              {zones.map((z) => <option key={z.id} value={z.id}>{z.name}{z.is_active ? '' : ' (off)'}</option>)}
            </select>
          )}
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-3 max-lg:overflow-y-auto">
          {NAV.filter((n) => !n.roles || can(...n.roles)).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setOpen(false)} className={navCls}>
              <Icon d={n.icon} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="m-3 flex items-center gap-2.5 rounded-xl border border-line bg-white/3 p-3">
          <div className="grid size-[34px] place-items-center rounded-full bg-linear-135 from-orange to-orange-2 font-extrabold text-[#111]">{user.name.slice(0, 1)}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[0.9rem] font-bold">{user.name}</div>
            <div className="text-xs text-muted capitalize">{user.role}</div>
          </div>
          <button className="icon-btn" title="Sign out" onClick={logout}>
            <Icon d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
          </button>
        </div>
      </aside>
      <div className={open ? 'fixed inset-0 z-30 hidden bg-black/50 max-lg:block' : 'hidden'} onClick={() => setOpen(false)} />
      <div className="min-w-0 flex-1 bg-[radial-gradient(900px_500px_at_100%_-10%,rgb(26_163_255/0.08),transparent_60%),radial-gradient(700px_400px_at_0%_110%,rgb(245_158_11/0.06),transparent_60%)]">
        <header className="sticky top-0 z-20 hidden h-14 items-center gap-2.5 border-b border-line bg-sidebar px-3.5 max-lg:flex">
          <button className="icon-btn size-[42px]" onClick={() => setOpen(true)} aria-label="Menu">
            <Icon d="M3 6h18M3 12h18M3 18h18" />
          </button>
          <Logo height={34} />
        </header>
        {/* Remount pages when the zone changes so every screen reloads its data. */}
        <Outlet key={zone} />
      </div>
    </div>
  )
}
