// Sidebar + route table source. `perm` is the *.read permission from the API.
export const navItems = [
  { label: 'Dashboard',   to: '/dashboard',   perm: 'dashboard.read',  icon: '📊', group: 'DASHBOARD' },
  { label: 'POS',         to: '/pos',         perm: 'bill.create',     icon: '🛒', group: 'DASHBOARD' },
  { label: 'Debts',       to: '/debts',       perm: 'debt.read',       icon: '🧾', group: 'MANAGEMENT' },
  { label: 'Prices',      to: '/prices',      perm: 'price.read',      icon: '🏷️', group: 'MANAGEMENT' },
  { label: 'Expenses',    to: '/expenses',    perm: 'expense.read',    icon: '💸', group: 'MANAGEMENT' },
  { label: 'Suppliers',   to: '/suppliers',   perm: 'supplier.read',   icon: '🚚', group: 'MANAGEMENT' },
  { label: 'Reports',     to: '/reports',       perm: 'report.read',     icon: '📈', group: 'MANAGEMENT' },
  { label: 'Expert AI',   to: '/expert-system', perm: 'report.read',     icon: '🧠', group: 'MANAGEMENT' },
  { label: 'Telegram Bot', to: '/telegram-bot', perm: 'report.read',     icon: '✈️', group: 'MANAGEMENT' },
  { label: 'Users',       to: '/users',       perm: 'user.read',       icon: '👤', group: 'ACCESS CONTROL' },
  { label: 'Roles',       to: '/roles',       perm: 'role.read',       icon: '🛡️', group: 'ACCESS CONTROL' },
  { label: 'Permissions', to: '/permissions', perm: 'permission.read', icon: '🔑', group: 'ACCESS CONTROL' },
  { label: 'Modules',     to: '/modules',     perm: 'module.read',     icon: '🧩', group: 'ACCESS CONTROL' },
  { label: 'Audit logs',  to: '/audit-logs',  perm: 'audit.read',      icon: '📜', group: 'ACCESS CONTROL' },
]

export const NAV_GROUPS = ['DASHBOARD', 'MANAGEMENT', 'ACCESS CONTROL']
