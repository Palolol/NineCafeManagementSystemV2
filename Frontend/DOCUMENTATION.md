# Nine Cafe Management System — Frontend Documentation

Complete technical documentation for the **Nine Cafe Management System (V2)** React + Tailwind CSS frontend located in `Frontend/`.

---

## 1. Overview & Tech Stack

The frontend is a Single Page Application (SPA) built for daily cafe operations in Cambodia, supporting dual-currency formatting (Cambodian Riel `៛` and USD `$` at `4,000 KHR = 1 USD`), daily sales & cash withdrawal tracking, Point of Sale (POS) ordering, customer debt management, operational expenses, supplier management, monthly financial reports, granular Role-Based Access Control (RBAC), and JSON audit log inspection.

| Layer | Package / Tech | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Library** | `react`, `react-dom` | `^19.0.0` | Component rendering, hooks, and Context state |
| **Routing** | `react-router-dom` | `^7.1.0` | Client-side routing, nested layouts, lazy-loaded routes, RBAC route guards |
| **Styling** | `tailwindcss`, `@tailwindcss/vite` | `^4.0.0` | Tailwind CSS v4 utility classes, `@theme` design tokens, and `@layer components` |
| **Build Tool** | `vite` | `^6.0.0` | Fast HMR dev server, `/api` proxy, and production bundling |
| **Vite Plugin** | `@vitejs/plugin-react` | `^4.3.4` | React Fast Refresh and JSX compilation |

---

## 2. Directory Structure

```text
Frontend/
├── index.html                        # HTML entry mounting <div id="root"> and /src/main.jsx
├── package.json                      # Dependencies & npm scripts (dev, build, preview)
├── vite.config.js                    # Vite config with React, Tailwind v4 plugin & /api proxy
├── .env.example                      # VITE_API_PROXY and VITE_API_BASE template
├── DOCUMENTATION.md                  # Full technical documentation (this file)
├── README.md                         # Quick-start guide
├── public/
│   ├── favicon.png
│   └── logo.png
└── src/
    ├── main.jsx                      # React root entry point
    ├── App.jsx                       # Wraps app in BrowserRouter, AuthProvider, CartProvider
    ├── style.css                     # Tailwind CSS v4 entry (@import "tailwindcss"), @theme tokens & @layer components
    ├── nav.js                        # Sidebar navigation items, permission requirements, and group labels
    ├── api/
    │   ├── client.js                 # Fetch HTTP wrapper, Bearer token injection, error parsing, 401 event
    │   ├── endpoints.js              # REST endpoint bindings & generic CRUD factory
    │   ├── session.js                # localStorage ('ncms_session') load/save/clear helpers
    │   └── mock/
    │       └── posMock.js            # In-memory mock API for POS categories, items, and bills
    ├── context/
    │   ├── AuthContext.jsx           # JWT session state, login/logout/clear, can(perm) RBAC helper
    │   └── CartContext.jsx           # POS cart lines, discount, cashReceived, totals & line actions
    ├── components/
    │   ├── BaseModal.jsx             # Accessible modal dialog (Escape key & backdrop click dismissal)
    │   └── CrudPage.jsx              # Schema-driven CRUD table & modal form engine
    ├── layouts/
    │   └── AppShell.jsx              # Responsive Tailwind sidebar, mobile drawer, topbar, API status, user menu
    ├── router/
    │   └── index.jsx                 # Lazy route registry, PublicOnly, RequireAuth, RequirePermission
    ├── utils/
    │   └── format.js                 # riel(), usd(), dateTime(), localDate(), todayStr()
    └── views/
        ├── LoginView.jsx             # JWT login form with password toggle & redirect query handling
        ├── ForbiddenView.jsx         # 403 No Access view
        ├── ComingSoonView.jsx        # Fallback view for unmapped routes
        ├── DashboardView.jsx         # Daily dashboard container (date nav, KPIs, quick sales, withdrawals)
        ├── dashComponent/
        │   ├── DashHeader.jsx        # Title & previous/next/today date selector
        │   ├── DashKpiCards.jsx      # Cups sold, income, and withdrawn KPI cards
        │   ├── DashQuickSale.jsx     # 1-cup quick sale buttons per price tier
        │   ├── DashSalesTable.jsx    # Sales breakdown table with +/− steppers & delete
        │   ├── DashWithdrawals.jsx   # Cash withdrawal create/edit form & table
        │   └── format.js             # Dashboard-specific date/currency helpers
        ├── pos/
        │   ├── PosView.jsx           # POS screen coordinating menu, cart, checkout & receipt print
        │   └── posComponent/
        │       ├── CategoryTabs.jsx  # Category filter pills ("All" + categories)
        │       ├── ItemGrid.jsx      # Clickable menu item cards
        │       ├── CartPanel.jsx     # Current bill table, discount/cash inputs, totals & actions
        │       └── CheckoutModal.jsx # Payment confirmation & mock bill success dialog
        ├── DebtsView.jsx             # Customer credit ledger + "Mark paid" action
        ├── PricesView.jsx            # KHR pricing tiers + USD conversion column
        ├── ExpensesView.jsx          # Operational expense tracker with userPublicId attribution
        ├── SuppliersView.jsx         # Supplier directory
        ├── ReportsView.jsx           # Monthly summary cards, bar chart & daily expense table
        ├── UsersView.jsx             # Staff account CRUD & role assignment
        ├── RolesView.jsx             # Role CRUD & module-grouped permission checklist modal
        ├── PermissionsView.jsx       # Permission dictionary CRUD linked to modules
        ├── ModulesView.jsx           # Permission module category CRUD
        └── AuditLogsView.jsx         # Filterable audit log table with expandable JSON before/after diff
```

---

## 3. Styling Architecture (Tailwind CSS v4)

Styling is powered by **Tailwind CSS v4** via `@tailwindcss/vite` (`vite.config.js`) and `src/style.css`:
- **`@theme` tokens**: Defines Nine Cafe palette colors (`--color-primary`, `--color-primary-hover`, `--color-light-primary`, `--color-success`, `--color-danger`, `--color-bg`, `--color-text`, `--color-heading`, `--color-border`, etc.) and `--font-sans` (`Plus Jakarta Sans`).
- **`@layer base`**: Sets base typography, body background (`bg-bg`), heading colors (`text-heading`), and link styling.
- **`@layer components`**: Defines shared reusable primitives (`.card`, `.page-head`, `.grid-stats`, `.btn`, `.btn.light`, `.btn.danger`, `.btn.small`, `.field-input`, `.field-label`, `.check`, `.table-wrap`, `.data-table`, `.badge`, `.alert`, `.empty`) so feature views and `CrudPage` remain concise and visually consistent.
- **Utility classes**: Layout shell (`AppShell.jsx`), Dashboard (`dashComponent/*`), POS (`posComponent/*`), Reports, Audit Logs, and modals are styled directly with Tailwind utility classes and responsive breakpoints (`sm:`, `md:`, `lg:`).

---

## 4. State Management (`src/context/`)

### `AuthContext.jsx`
Provides `AuthProvider` and `useAuth()`:
- **State**: `session` initialized synchronously from `localStorage` (`ncms_session`) via `loadSession()`.
- **Derived values**:
  - `isAuthenticated`: `Boolean(session?.token)`
  - `user`: `session?.user ?? null` (contains `userId`, `username`, `fullName`, `role`, `permissions`)
  - `isAdmin`: `true` when `user.role` equals `'admin'` (case-insensitive)
- **Methods**:
  - `can(perm)`: Returns `true` if `!perm`, `isAdmin` is `true`, or `user.permissions` contains `perm` (case-insensitive).
  - `login(username, password)`: Calls `POST /api/auth/login`, saves `{ token, user }` to `localStorage` and React state, and returns the session object.
  - `logout()`: Calls `POST /api/auth/logout` (blacklists JWT on the server) and clears local state even if the token is already expired.
  - `clear()`: Removes `ncms_session` and resets `session` to `null`.
- **401 Auto-Logout**: Subscribes to the global `ncms:unauthorized` `CustomEvent` dispatched by `api/client.js` whenever an authenticated request returns HTTP `401`.

### `CartContext.jsx`
Provides `CartProvider` and `useCart()` for the POS screen:
- **State**: `lines` (`{ id, name, price, qty }`), `discount` (KHR), `cashReceived` (KHR).
- **Computed values**:
  - `subtotal`: Sum of `line.price * line.qty`
  - `afterDiscount`: `Math.max(0, subtotal - discount)`
  - `grandTotal`: Equals `afterDiscount`
  - `balance`: `cashReceived - grandTotal` (negative = owed, non-negative = change)
  - `itemCount`: Total unit quantity across all lines
- **Actions**: `addItem(item)`, `increment(id)`, `decrement(id)` (removes line if `qty <= 1`), `removeLine(id)`, `clear()`.

---

## 5. Routing, Navigation & RBAC

### Navigation Source (`src/nav.js`)
`navItems` is the single source of truth for sidebar links, icons, route titles, groups (`DASHBOARD`, `MANAGEMENT`, `ACCESS CONTROL`), and required permission codes (`perm`).

### Router & Guards (`src/router/index.jsx`)
Uses `React.lazy` + `Suspense` for code-split views and three guard wrappers:
1. **`PublicOnly`**: Used on `/login`. Redirects authenticated users to `firstAllowedPath(auth)`.
2. **`RequireAuth`**: Wraps `AppShell` (`/`). Redirects unauthenticated users to `/login?redirect=<encodedPath>`.
3. **`RequirePermission`**: Checks `auth.can(perm)`. Redirects unauthorized users to `/forbidden`.

| Route | Component | Required Permission | Notes |
| :--- | :--- | :--- | :--- |
| `/login` | `LoginView` | Public | JWT sign-in form |
| `/dashboard` | `DashboardView` | `dashboard.read` | Daily sales, KPIs, withdrawals |
| `/pos` | `PosView` | `bill.create` | POS ordering screen (currently backed by `posMock.js`) |
| `/debts` | `DebtsView` | `debt.read` | Customer tabs + `Mark paid` (`debt.update`) |
| `/prices` | `PricesView` | `price.read` | KHR pricing tiers |
| `/expenses` | `ExpensesView` | `expense.read` | Operational expenses |
| `/suppliers` | `SuppliersView` | `supplier.read` | Vendor directory |
| `/reports` | `ReportsView` | `report.read` | Monthly revenue/expense/profit report |
| `/users` | `UsersView` | `user.read` | Staff accounts & roles |
| `/roles` | `RolesView` | `role.read` | Roles & permission matrix |
| `/permissions` | `PermissionsView` | `permission.read` | Permission definitions |
| `/modules` | `ModulesView` | `module.read` | Module categories |
| `/audit-logs` | `AuditLogsView` | `audit.read` | Audit trail + JSON diff viewer |
| `/forbidden` | `ForbiddenView` | Authenticated | 403 Access Denied screen |

---

## 6. API Layer (`src/api/`)

- **`client.js`**: Wraps `fetch` with base URL `import.meta.env.VITE_API_BASE || '/api'`, serializes query params (ignoring empty/null values), attaches `Authorization: Bearer <token>`, extracts ASP.NET Core ProblemDetails / validation `errors` objects into `ApiError`, and dispatches `ncms:unauthorized` on HTTP `401` when a token is present.
- **`endpoints.js`**: Defines `crud(base)` factory (`list`, `get`, `create`, `update`, `remove`) and exports domain APIs: `authApi`, `dashboardApi`, `usersApi`, `modulesApi`, `rolesApi`, `permissionsApi`, `debtsApi`, `pricesApi`, `expensesApi`, `suppliersApi`, `reportsApi`, `auditApi`.
- **`mock/posMock.js`**: Temporary in-memory data store (`MOCK_CATEGORIES`, `MOCK_ITEMS`, `mockPosApi.createBill`) used by `PosView.jsx` until backend POS endpoints are added.

---

## 7. Reusable Components (`src/components/`)

### `BaseModal.jsx`
Props: `title`, `subtitle`, `onClose`, `children`.
- Renders a centered modal over a semi-transparent backdrop.
- Closes on `Escape` key press or clicking directly on the backdrop (`e.target === e.currentTarget`).

### `CrudPage.jsx`
Props:
- `title`: Page heading
- `singular`: Entity label for buttons/confirmations (default `'item'`)
- `api`: `{ list, create, update, remove }`
- `perm`: Permission prefix (checks `${perm}.create`, `${perm}.update`, `${perm}.delete`)
- `columns`: Array of `{ key, label, format?(val, row), badge?(val, row) -> { text, cls } }`
- `fields`: Array of `{ key, label, type?, required?, default?, min?, step?, numeric?, options? (array | async fn) }`
- `extraPayload(editingRow)`: Optional callback merging extra fields (e.g., `userPublicId` in `ExpensesView`)
- `renderActions(row, reload)`: Optional render prop for extra row actions (e.g., `Mark paid` in `DebtsView`)

---

## 8. Vue to React + Tailwind Migration Summary

| Previous Vue Setup | Current React + Tailwind Setup |
| :--- | :--- |
| `vue` + `@vitejs/plugin-vue` | `react` + `react-dom` + `@vitejs/plugin-react` |
| `pinia` (`stores/auth.js`, `stores/cart.js`) | React Context (`context/AuthContext.jsx`, `context/CartContext.jsx`) |
| `vue-router` (`router/index.js`, `<RouterView>`, `<RouterLink>`) | `react-router-dom` (`router/index.jsx`, `<Outlet>`, `<NavLink>`, guard components) |
| SFC `<script setup>` + `ref` / `reactive` / `computed` | Function components + `useState` / `useMemo` / `useCallback` / `useEffect` |
| Vue `<slot name="actions" :row="r" :reload="load" />` | React render prop `renderActions={(row, reload) => ...}` in `CrudPage.jsx` |
| Vue `v-model` / `defineModel` | Controlled props (`value` / `onChange`) |
| Vanilla CSS + `<style scoped>` files | Tailwind CSS v4 (`@tailwindcss/vite`, `@theme` tokens & `@layer components` in `style.css`) |

---

## 9. DevContainer, Setup & Scripts

### Using `.devcontainer` (VS Code / GitHub Codespaces)
The repository includes a pre-configured `.devcontainer/` stack:
- **`.devcontainer/Dockerfile`**: `.NET 10 SDK` + `Node.js 22.11.0` + `dotnet-ef` + Docker CLI.
- **`.devcontainer/docker-compose.yml`**: Runs the `app` service alongside SQL Server 2022 (`db` service) with `ConnectionStrings__DefaultConnection` pre-wired.
- **`.devcontainer/devcontainer.json`**:
  - Installs VS Code extensions `ms-dotnettools.csdevkit` and `bradlc.vscode-tailwindcss`
  - Forwards ports `5256` (API) and `5173` (Frontend Vite server)
  - Runs `cd Frontend && npm install` automatically via `postCreateCommand`
- **`.devcontainer/entrypoint.sh`**: Waits until SQL Server (`db:1433`) is ready before executing commands.

### Local Commands
```bash
cd Frontend
cp .env.example .env   # Optional: configure VITE_API_PROXY or VITE_API_BASE
npm install
npm run dev            # Development server on http://localhost:5173
npm run build          # Production build to Frontend/dist/
npm run preview        # Preview production build
```

### Environment Variables
| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_PROXY` | `http://localhost:5256` | Vite dev server proxy target for `/api/*` |
| `VITE_API_BASE` | `/api` | Base URL used by `src/api/client.js` |
