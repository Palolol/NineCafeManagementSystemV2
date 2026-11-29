# ☕ Nine Cafe Management System (V2)

A full-stack cafe operations, financial ledger, POS, and role-based administration platform consisting of:
- **Frontend (`Frontend/`):** Single Page Application built with **React 19**, **React Router v7**, **Tailwind CSS v4**, and **Vite** (see [Frontend Documentation](Frontend/DOCUMENTATION.md)).
- **Backend (`NineCafeApi/`):** Enterprise-grade REST API built with **ASP.NET Core Web API (.NET 10)** and **Entity Framework Core (SQL Server)**.

Designed specifically for daily cafe operations in Cambodia—featuring dual-currency tracking (Cambodian Riel `៛` & USD `$` at `4,000 KHR/USD`), real-time daily sales and cash withdrawal dashboards, Point of Sale (POS) ordering, customer debt ledger, staff operational expenses, supplier directory, monthly profit/loss reports, granular permission-based access control (RBAC), and automatic JSON audit logging.

---

## 📁 Repository Structure

```text
NineCafeManagementSystemV2/
├── .devcontainer/                 # VS Code / Codespaces DevContainer (.NET 10 + Node 22 + SQL Server 2022)
│   ├── devcontainer.json          # Forwards 5256 (API) & 5173 (Frontend), C# Dev Kit + Tailwind extensions
│   ├── docker-compose.yml         # app + SQL Server (db) services
│   ├── Dockerfile                 # .NET 10, Node 22.11.0, dotnet-ef, Docker CLI
│   └── entrypoint.sh              # Waits for SQL Server readiness
├── dev.sh                         # Starts both NineCafeApi (:5256) and Frontend (:5173)
├── README.md                      # Project overview (this file)
├── Frontend/                      # React 19 + Tailwind CSS v4 + Vite SPA
│   ├── DOCUMENTATION.md           # Detailed frontend, Tailwind & Vue-to-React migration docs
│   ├── README.md                  # Frontend quick-start
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js             # React + Tailwind v4 plugins, proxies /api to http://localhost:5256
│   └── src/
│       ├── api/                   # Fetch client, endpoints, session storage, POS mock API
│       ├── components/            # BaseModal, CrudPage
│       ├── context/               # AuthContext, CartContext
│       ├── layouts/               # AppShell (responsive sidebar, topbar, user dropdown)
│       ├── router/                # React Router v7 routes & RBAC guards
│       ├── utils/                 # Dual-currency & date formatting helpers
│       └── views/                 # Dashboard, POS, Debts, Prices, Expenses, Suppliers, Reports, RBAC, AuditLogs
└── NineCafeApi/
    └── NineCafeApi/               # ASP.NET Core Web API (.NET 10)
        ├── Authorization/         # Dynamic Policy Provider, Handler & Perm Constants
        ├── Controllers/           # RESTful API Controllers protected by [HasPermission]
        ├── Data/                  # EF Core AppDbContext (with Audit Interceptor) & DatabaseSeeder
        ├── DTOs/                  # Request & Response Data Transfer Objects
        ├── Migrations/            # EF Core Code-First SQL Server Migrations
        ├── Models/                # Domain & Relational Database Entities
        └── Services/              # Decoupled Business Logic Layer
```

---

## ✨ Core Features

1. **Daily Operations Dashboard (`/dashboard`, `/api/dashboard`):** Real-time KPI cards (cups sold, daily income in KHR/USD, cash withdrawals), date navigation, 1-cup quick sale buttons, inline quantity adjustments, and withdrawal create/edit/delete.
2. **Point of Sale (`/pos`):** Category filtering, item grid, live cart calculations (subtotal, discount, grand total, cash received, change), checkout modal, and receipt printing (currently backed by `src/api/mock/posMock.js`).
3. **Customer Debt & Credit Ledger (`/debts`, `/api/debts`):** Track unpaid customer tabs with `Paid` / `Unpaid` badges and one-click settlement (`PATCH /api/debts/{id}/pay`).
4. **Operational Expenses (`/expenses`, `/api/expenses`):** Record daily cafe costs attributed to staff accounts (`userPublicId`).
5. **KHR Pricing Tiers (`/prices`, `/api/prices`):** Manage unit prices in Riel (`min 100 ៛`) with live USD conversion and deletion protection.
6. **Supplier Directory (`/suppliers`, `/api/suppliers`):** Vendor contact notebook (`Name`, `Product`, `ContactInfo`, `Address`, `Note`).
7. **Monthly Financial Reports (`/reports`, `/api/reports`):** Monthly income, expenses, profit, daily sales bar chart, and daily expense table.
8. **Granular RBAC (`/users`, `/roles`, `/permissions`, `/modules`):** 6-table security model (`Users`, `Roles`, `Permissions`, `Modules`, `UserRoles`, `RolePermissions`) enforced on both API endpoints (`[HasPermission]`) and React routes/actions (`auth.can(perm)`).
9. **Automatic System Audit Trail (`/audit-logs`, `/api/audit-logs`):** Captures `create`, `update`, and `delete` operations with expandable `BeforeData` and `AfterData` JSON snapshots.

---

## 🚀 Getting Started

### Option A: DevContainer (Recommended for Docker / Codespaces)
1. Open the repository in VS Code and select **Reopen in Container** (or launch in GitHub Codespaces).
2. The container installs `.NET 10`, `Node.js 22.11.0`, `SQL Server 2022`, `C# Dev Kit`, and `Tailwind CSS IntelliSense`, and automatically runs `cd Frontend && npm install`.
3. Ports `5256` (API) and `5173` (Frontend) are forwarded automatically. Run `./dev.sh` from the workspace root to start both servers.

### Option B: Local Setup

#### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/) & [SQL Server](https://www.microsoft.com/sql-server/)
- [Node.js](https://nodejs.org/) (`18+`) and `npm`

#### 1. Backend Setup (`NineCafeApi`)
```bash
cd NineCafeApi/NineCafeApi
# Configure ConnectionStrings:DefaultConnection in appsettings.json, then apply migrations:
dotnet ef database update
dotnet run --urls "http://0.0.0.0:5256"
```
Scalar API documentation is available in development at `/scalar/v1` (OpenAPI JSON at `/openapi/v1.json`).

#### 2. Frontend Setup (`Frontend`)
```bash
cd Frontend
cp .env.example .env
npm install
npm run dev        # http://localhost:5173
```

Or run both together from the repository root:
```bash
./dev.sh
```

### Production Build (Frontend)
```bash
cd Frontend
npm run build      # Outputs bundle to Frontend/dist/
npm run preview
```

---

## 🔑 Default Administrator Credentials

Seeded automatically on API startup by `DatabaseSeeder`:

| Field | Value |
| :--- | :--- |
| **Username** | `admin` |
| **Password** | `Abcd1234%` |
| **Role** | `Admin` (unrestricted permission bypass) |
