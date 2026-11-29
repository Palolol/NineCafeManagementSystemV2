import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { NAV_GROUPS, navItems } from '../nav'

/**
 * Authenticated application shell with responsive Tailwind sidebar navigation and topbar user menu.
 */
export default function AppShell() {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    setSidebarOpen(false)
    setDropdownOpen(false)
  }, [location.pathname])

  useEffect(() => {
    function handleOutsideClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const visibleItems = useMemo(
    () => navItems.filter((item) => auth.can(item.perm)),
    [auth]
  )

  const groupedNav = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        group,
        items: visibleItems.filter((item) => item.group === group),
      })).filter((g) => g.items.length > 0),
    [visibleItems]
  )

  const pageTitle = useMemo(() => {
    if (location.pathname === '/forbidden') return 'No access'
    return navItems.find((item) => item.to === location.pathname)?.label || ''
  }, [location.pathname])

  const displayName = auth.user?.fullName || auth.user?.username || ''
  const username = auth.user?.username ? `@${auth.user.username}` : ''
  const roleName = auth.user?.role || ''
  const avatarInitial = (displayName || '?').charAt(0).toUpperCase()

  async function handleLogout() {
    setDropdownOpen(false)
    await auth.logout()
    navigate('/login')
  }

  return (
    <div className="flex min-h-screen bg-bg">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-19 bg-dark/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-20 flex w-[220px] flex-col overflow-y-auto border-r border-border bg-white transition-transform duration-200 ease-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex shrink-0 items-center gap-2.5 border-b border-border px-4 pt-5 pb-4">
          <img
            src="/favicon.png"
            alt="Nine Cafe logo"
            className="h-[42px] w-[42px] shrink-0 object-contain"
          />
          <div className="flex flex-col leading-tight">
            <span className="text-base font-extrabold tracking-tight text-heading">
              Nine Cafe
            </span>
            <span className="mt-0.5 text-[9px] font-bold tracking-widest text-[#9eaabf] uppercase">
              MANAGEMENT SYSTEM
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 pt-2.5 pb-5">
          {groupedNav.map(({ group, items }) => (
            <div key={group}>
              <div className="px-2 pt-3.5 pb-1.5 text-[10px] font-bold tracking-widest text-[#9eaabf] uppercase">
                {group}
              </div>
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `mb-px flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-light-primary text-primary'
                        : 'text-text hover:bg-bg hover:text-heading'
                    }`
                  }
                >
                  <span className="w-[22px] shrink-0 text-center text-[17px] leading-none">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:ml-[220px]">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b border-border bg-white px-5 lg:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              className="flex h-9 w-9 shrink-0 cursor-pointer flex-col justify-center gap-[5px] rounded-lg border border-border bg-white px-2 py-1.5 lg:hidden"
              aria-label="Toggle menu"
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <span className="block h-0.5 w-full rounded bg-heading" />
              <span className="block h-0.5 w-full rounded bg-heading" />
              <span className="block h-0.5 w-full rounded bg-heading" />
            </button>
            <span className="text-[17px] font-bold text-heading">{pageTitle}</span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-[#c6f6d5] bg-[#f0fff4] px-3 py-1 text-xs font-bold whitespace-nowrap text-[#276749] sm:flex">
              <span className="h-[7px] w-[7px] shrink-0 animate-pulse rounded-full bg-[#38a169]" />
              API Online
            </div>

            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                className="flex min-w-0 cursor-pointer items-center gap-2 rounded-[10px] border border-border bg-white py-[5px] pr-2.5 pl-[5px] transition-colors hover:border-[#d0dae8] hover:bg-bg"
                onClick={() => setDropdownOpen((open) => !open)}
              >
                <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1a73e8] to-[#0f52ba] text-[15px] font-extrabold text-white">
                  {avatarInitial}
                </div>
                <div className="hidden flex-col items-start leading-tight sm:flex">
                  <span className="max-w-[120px] truncate text-[13px] font-bold text-heading">
                    {displayName}
                  </span>
                  <span className="text-[11px] font-medium text-[#9eaabf]">
                    {roleName}
                  </span>
                </div>
                <span
                  className={`inline-block text-base leading-none text-[#9eaabf] transition-transform duration-150 ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                >
                  &#8964;
                </span>
              </button>

              {dropdownOpen && (
                <div
                  className="absolute right-0 top-[calc(100%+8px)] z-[100] min-w-[230px] overflow-hidden rounded-xl border border-border bg-white py-1.5 shadow-[0_8px_32px_rgba(17,28,45,0.14)]"
                  style={{ animation: 'dropdownIn 0.15s ease' }}
                >
                  <div className="flex items-center gap-3 px-4 pt-3.5 pb-3">
                    <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1a73e8] to-[#0f52ba] text-lg font-extrabold text-white">
                      {avatarInitial}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-heading">{displayName}</div>
                      <div className="mt-0.5 text-xs text-[#9eaabf]">{username}</div>
                      <span className="mt-1.5 inline-block rounded-full bg-light-primary px-2.5 py-0.5 text-[11px] font-bold text-primary">
                        {roleName}
                      </span>
                    </div>
                  </div>

                  <div className="my-1 h-px bg-border" />

                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-semibold text-heading transition-colors hover:bg-bg"
                    onClick={() => setDropdownOpen(false)}
                  >
                    <span className="w-5 shrink-0 text-center text-[15px] leading-none">
                      👤
                    </span>
                    My Profile
                  </button>
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-semibold text-heading transition-colors hover:bg-bg"
                    onClick={() => setDropdownOpen(false)}
                  >
                    <span className="w-5 shrink-0 text-center text-[15px] leading-none">
                      🔑
                    </span>
                    Change Password
                  </button>
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-semibold text-heading transition-colors hover:bg-bg"
                    onClick={() => setDropdownOpen(false)}
                  >
                    <span className="w-5 shrink-0 text-center text-[15px] leading-none">
                      ⚙️
                    </span>
                    API Server Settings
                  </button>

                  <div className="my-1 h-px bg-border" />

                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-semibold text-[#e53e3e] transition-colors hover:bg-[#fff5f5]"
                    onClick={handleLogout}
                  >
                    <span className="w-5 shrink-0 text-center text-[15px] leading-none">
                      🚪
                    </span>
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-3.5 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
