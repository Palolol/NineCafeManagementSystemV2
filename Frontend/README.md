# NCMS Frontend (React 19 + Tailwind CSS v4 + Vite)

A modern, responsive Single Page Application (SPA) for **Nine Cafe Management System (V2)** built with **React 19**, **React Router v7**, **Tailwind CSS v4**, and **Vite**.

> See [DOCUMENTATION.md](./DOCUMENTATION.md) for full architecture, Tailwind styling, state management, RBAC, `.devcontainer`, and Vue-to-React migration documentation.

---

## Quick Start

```bash
cd Frontend
npm install
npm run dev        # Starts dev server on http://localhost:5173
```

The Vite dev server proxies `/api` requests to the .NET API (default `http://localhost:5256`; override via `VITE_API_PROXY` in `.env`).

---

## Architecture Overview

- **Styling (`src/style.css`, `vite.config.js`):** Tailwind CSS v4 (`@tailwindcss/vite`) with `@theme` brand color tokens, `@layer components` primitives, and utility classes across all layouts and views.
- **State & Auth (`src/context/AuthContext.jsx`, `src/context/CartContext.jsx`):** React Context providers managing JWT sessions (`localStorage`), user profiles, RBAC `can(perm)` checks, and POS cart state.
- **Routing & RBAC (`src/router/index.jsx`, `src/nav.js`):** Lazy-loaded React Router routes wrapped in `RequireAuth`, `PublicOnly`, and `RequirePermission` guards.
- **API Client (`src/api/`):** Fetch client with automatic Bearer token injection, uniform error parsing, and `ncms:unauthorized` 401 session cleanup.
- **Reusable CRUD Engine (`src/components/CrudPage.jsx`, `src/components/BaseModal.jsx`):** Declarative table + modal form engine powering Debts, Prices, Expenses, and Suppliers.

---

## Implemented Views & Routes

| Route | Component | Permission | Description |
| :--- | :--- | :--- | :--- |
| `/login` | `LoginView.jsx` | *Public* | JWT authentication screen |
| `/dashboard` | `DashboardView.jsx` | `dashboard.read` | Daily KPIs, quick sales, and cash withdrawals |
| `/pos` | `PosView.jsx` | `bill.create` | POS ordering screen, cart, checkout & receipt print (mock API) |
| `/debts` | `DebtsView.jsx` | `debt.read` | Customer credit tabs and one-click settlement |
| `/prices` | `PricesView.jsx` | `price.read` | KHR pricing tiers with USD conversion |
| `/expenses` | `ExpensesView.jsx` | `expense.read` | Operational expense tracking |
| `/suppliers` | `SuppliersView.jsx` | `supplier.read` | Vendor & supplier directory |
| `/reports` | `ReportsView.jsx` | `report.read` | Monthly revenue, expenses, profit & daily chart |
| `/users` | `UsersView.jsx` | `user.read` | Staff account management & role assignment |
| `/roles` | `RolesView.jsx` | `role.read` | Role management & module-grouped permission picker |
| `/permissions` | `PermissionsView.jsx` | `permission.read` | Granular permission dictionary |
| `/modules` | `ModulesView.jsx` | `module.read` | Permission module categories |
| `/audit-logs` | `AuditLogsView.jsx` | `audit.read` | Filterable audit log viewer with JSON snapshots |
| `/forbidden` | `ForbiddenView.jsx` | *Authenticated* | 403 Access Denied view |

---

## Build & Scripts

```bash
npm run dev        # Run Vite development server with HMR
npm run build      # Compile production bundle to dist/
npm run preview    # Preview production build locally
```
