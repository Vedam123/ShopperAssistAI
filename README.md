# 📡 TelecomHub — Dealer & Customer Portal

Full-stack telecom ordering platform. Python Flask backend + React 18 frontend.

---

## 🚀 Quick Start

### Prerequisites
| Tool | Min version |
|------|-------------|
| Python | 3.10+ |
| Node.js | 18+ |
| npm | 9+ |

### 1 — Install (first time only)

**Linux / macOS**
```bash
cd DealerApp
./scripts/install.sh
```

**Windows**
```bat
cd DealerApp
scripts\install.bat
```

What install does:
- Creates a Python **virtual environment** at `backend/.venv`
- Installs all Python packages from `requirements.txt` inside the venv
- Initialises and seeds the SQLite database (`backend/db/telecom.db`)
- Runs `npm install` for the React frontend

### 2 — Start

```bash
./scripts/start.sh      # Linux / macOS
scripts\start.bat       # Windows
```

| Service  | URL |
|----------|-----|
| Frontend | http://localhost:3000 |
| Backend  | http://localhost:5000 |

### 3 — Stop

```bash
./scripts/stop.sh       # Linux / macOS
scripts\stop.bat        # Windows
```

---

## ⚙️ Configuration — `config.json`

All settings live in `DealerApp/config.json`:

```json
{
  "database": {
    "sqlite": { "path": "db/telecom.db" }   // relative to backend/
  },
  "server":  { "host": "0.0.0.0", "port": 5000 },
  "jwt":     { "secret_key": "CHANGE_ME", "access_token_expires_hours": 24 },
  "mock_apis": {
    "availability_check": { "delay_ms": 300 },
    "credit_check":        { "delay_ms": 500 }
  },
  "ai": {
    "api_key": "YOUR_ANTHROPIC_API_KEY_HERE",   // leave as-is for mock mode
    "model":   "claude-haiku-4-5-20251001"
  },
  "seed_data": { ... }   // demo user credentials
}
```

> ⚠️ **Production checklist:** change `jwt.secret_key`; add a real `ai.api_key`.

---

## 🧪 Demo Accounts

| Role     | Username | Password  | Notes |
|----------|----------|-----------|-------|
| Customer | `user`   | `password`| Regular customer flow |
| Dealer   | `dealer` | `password`| Uses company code in credit check |
| Admin    | `admin`  | `admin123`| Full access |

**Discount codes:** `WELCOME10` (10% off) · `SAVE5` (€5 off)

---

## 🗂 Project Structure

```
DealerApp/
├── config.json                  ← All configuration
├── scripts/
│   ├── install.sh / .bat        ← One-command setup
│   ├── start.sh   / .bat        ← Start both servers
│   └── stop.sh    / .bat        ← Stop both servers
│
├── backend/
│   ├── app.py                   ← Flask entry point
│   ├── requirements.txt
│   ├── .venv/                   ← Virtual environment (created by install)
│   ├── db/
│   │   ├── schema.sql           ← Full database schema (15 tables)
│   │   └── telecom.db           ← SQLite DB (created on first run)
│   ├── routes/
│   │   ├── auth.py              ← /login  /register  /me
│   │   ├── products.py          ← /products  /categories  /campaigns  /bundles
│   │   ├── cart.py              ← /cart  /cart/add  /cart/remove  /apply-discount
│   │   ├── orders.py            ← /create-order  /credit-check  /contract/*
│   │   ├── availability.py      ← /check-availability  (mock)
│   │   └── ai_routes.py         ← /ai/ask  (Anthropic or mock)
│   └── services/
│       ├── auth_utils.py        ← JWT create / decode / hash
│       ├── decorators.py        ← @login_required  @role_required
│       └── seed.py              ← Demo data seeder
│
└── frontend/
    ├── package.json
    └── src/
        ├── App.js               ← Routes & providers
        ├── index.css            ← Global styles
        ├── services/api.js      ← All Axios calls
        ├── context/
        │   ├── AuthContext.js
        │   └── CartContext.js
        ├── components/
        │   ├── Navbar.js
        │   └── AIPanel.js       ← Floating AI chat widget
        └── pages/
            ├── LandingPage.js
            ├── LoginPage.js
            ├── RegisterPage.js
            ├── CatalogPage.js
            ├── ProductDetailPage.js
            ├── CartPage.js
            ├── CheckoutPage.js  ← Address → Credit Check → Review (3 steps)
            ├── ContractPage.js
            ├── ThankYouPage.js
            └── OrdersPage.js
```

---

## 🔌 API Reference

| Method | Endpoint               | Auth | Description |
|--------|------------------------|------|-------------|
| POST   | /api/login             | No   | JWT login |
| POST   | /api/register          | No   | Create account |
| GET    | /api/me                | Yes  | Current user info |
| GET    | /api/products          | No   | Products (filterable by category_id) |
| GET    | /api/categories        | No   | All categories |
| GET    | /api/campaigns         | No   | Active campaigns |
| GET    | /api/bundles           | No   | Bundle packages |
| POST   | /api/cart/add          | Yes  | Add item |
| GET    | /api/cart              | Yes  | View cart + totals |
| DELETE | /api/cart/remove/:id   | Yes  | Remove item |
| DELETE | /api/cart/clear        | Yes  | Clear cart |
| POST   | /api/apply-discount    | Yes  | Apply promo code |
| POST   | /api/check-availability| No   | Address availability (mock) |
| POST   | /api/credit-check      | Yes  | Credit check (mock) |
| POST   | /api/create-order      | Yes  | Place order from cart |
| GET    | /api/contract/summary  | Yes  | View contract |
| POST   | /api/contract/sign     | Yes  | Sign contract |
| GET    | /api/orders            | Yes  | Order history |
| POST   | /api/ai/ask            | No   | AI assistant |

---

## 🐛 Bugs Fixed (from original tar)

1. **Expired campaign & discount dates** — all dates were 2024/2025; updated to 2026–2028 so campaigns show on products and promo codes work.
2. **Relative paths in app.py** — DB path could break if run from a different working directory; now uses `os.path.abspath(__file__)`.
3. **Relative config paths in routes** — `orders.py`, `availability.py`, `ai_routes.py`, `auth_utils.py` used `os.path.dirname(__file__)` (relative); changed to `os.path.abspath(__file__)`.
4. **`install.sh`/`install.bat` venv activation** — old scripts activated the venv in a sub-shell so `python` still ran outside it; fixed to activate and run in the same shell session.
5. **Redundant scripts** — removed `backend/setup.sh` and `scripts/installm.sh` (duplicate logic, confusing entry points).
6. **`CatalogPage` loading state** — `setLoading(false)` was missing from the error/finally path when changing categories.
7. **`CheckoutPage` stale `orderId` state** — `orderId` was set but never used before navigation; removed the state and navigate directly from the API response.
8. **`Navbar` cart refresh when logged out** — `refreshCart()` was called unconditionally in `useEffect`, causing a 401 on page load for guests; guarded with `if (user)`.
