import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { navItems } from '../nav'
import AppShell from '../layouts/AppShell'

const LoginView = lazy(() => import('../views/LoginView'))
const ForbiddenView = lazy(() => import('../views/ForbiddenView'))
const ComingSoonView = lazy(() => import('../views/ComingSoonView'))

const builtViews = {
  '/dashboard': lazy(() => import('../views/DashboardView')),
  '/debts': lazy(() => import('../views/DebtsView')),
  '/prices': lazy(() => import('../views/PricesView')),
  '/expenses': lazy(() => import('../views/ExpensesView')),
  '/suppliers': lazy(() => import('../views/SuppliersView')),
  '/reports': lazy(() => import('../views/ReportsView')),
  '/expert-system': lazy(() => import('../views/ExpertSystemView')),
  '/telegram-bot': lazy(() => import('../views/TelegramBotView')),
  '/users': lazy(() => import('../views/UsersView')),
  '/roles': lazy(() => import('../views/RolesView')),
  '/permissions': lazy(() => import('../views/PermissionsView')),
  '/modules': lazy(() => import('../views/ModulesView')),
  '/audit-logs': lazy(() => import('../views/AuditLogsView')),
  '/pos': lazy(() => import('../views/pos/PosView')),
}

export function firstAllowedPath(authState) {
  const can = (perm) => {
    if (!perm || authState.isAdmin) return true
    const target = String(perm).toLowerCase()
    return (authState.user?.permissions || []).some(
      (p) => String(p).toLowerCase() === target
    )
  }
  return navItems.find((n) => can(n.perm))?.to || '/forbidden'
}

function PublicOnly({ children }) {
  const auth = useAuth()
  if (auth.isAuthenticated) {
    return <Navigate to={firstAllowedPath(auth)} replace />
  }
  return children
}

function RequireAuth({ children }) {
  const auth = useAuth()
  const location = useLocation()
  if (!auth.isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  return children
}

function RequirePermission({ perm, children }) {
  const auth = useAuth()
  if (perm && !auth.can(perm)) {
    return <Navigate to="/forbidden" replace />
  }
  return children
}

/**
 * Central application router with authentication and RBAC permission guards.
 */
export default function AppRoutes() {
  return (
    <Suspense fallback={<div className="empty">Loading…</div>}>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnly>
              <LoginView />
            </PublicOnly>
          }
        />

        <Route
          path="/"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          {navItems.map((n) => {
            const View = builtViews[n.to]
            return (
              <Route
                key={n.to}
                path={n.to.slice(1)}
                element={
                  <RequirePermission perm={n.perm}>
                    {View ? (
                      <View />
                    ) : (
                      <ComingSoonView title={n.label} legacy={n.legacy} />
                    )}
                  </RequirePermission>
                }
              />
            )
          })}
          <Route path="forbidden" element={<ForbiddenView />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
