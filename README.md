# Twiggy Genie — Order Food from Any AI Assistant, over MCP

A full-stack conversational Indian food ordering platform across 6 cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) built with **Next.js App Router + TypeScript (strict) + Tailwind CSS + Neon Serverless Postgres (Drizzle ORM) + Vercel AI SDK (Gemini Flash) + official MCP SDK**.

Twiggy Genie exposes the exact same safety-hardened ordering engine both inside the **Genie web chat UI** and over a stateless remote **Streamable HTTP MCP endpoint (`/mcp`)**.

---

## Feature Status Matrix

| ID | Feature | Status | Notes |
| :--- | :--- | :---: | :--- |
| M1 | Accounts & Dietary Profiles | ✅ Complete | Email/password signup & login, demo account, isolated per-user profiles (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, city, default budget |
| M2 | Food Commerce Operations | ✅ Complete | 120 restaurants & 3,000 dishes, distance+prep ETA formula, closed-restaurant blocking, deterministic order simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`), cancellation |
| M3 | Remote MCP Endpoint (`/mcp`) | ✅ Complete | Stateless Streamable HTTP, Bearer token auth, CORS enabled, strict Zod schemas, exact 8 tools |
| M4 | Genie Conversational Ordering | ✅ Complete | Streaming Vercel AI SDK + Gemini Flash, multi-turn edits, one clarifying question on ambiguity, inline preview & confirmation |
| M5 | Hard Safety & Policy Guardrails | ✅ Complete | Code-level allergen & diet hard blocks, closed-restaurant block, server-side `confirmation_id` + `cart_hash` + expiry, ₹2,000 high-value gate, seed- & tool-time prompt-injection sanitizer |
| M6 | End-to-End Evaluation Suite | ✅ Ready to Run | `scripts/eval.ts` tests ≥25 intents via `POST /api/eval/token` + `/mcp` and writes `evals/latest_results.json` (run against live DB; see below) |
| G1 | Collapsible Live Action Trace | ✅ Complete | `ToolTracePill` shows expandable JSON input/output for every tool call |
| G2 | Order History Preference Memory | ✅ Complete | Genie system prompt includes recent orders + empty-cart "Your usual from …?" shortcut |
| G3 | Live Order Updates (SSE) | ✅ Complete | `GET /api/orders/[id]/stream` pushes live transitions into the 5-step milestone stepper |

---

## Quick Start

### 1. Prerequisites
- Node.js 20+
- A [Neon Serverless PostgreSQL](https://neon.tech) database
- A [Google AI Studio Gemini API key](https://aistudio.google.com)

### 2. Install & Configure
```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:
```env
DATABASE_URL=postgresql://user:password@ep-your-project.region.aws.neon.tech/neondb?sslmode=require
JWT_SECRET=<32-byte random hex>
GEMINI_API_KEY=<your-gemini-api-key>
GEMINI_MODEL=gemini-2.5-flash
NEXT_PUBLIC_APP_URL=http://localhost:3000
DEMO_USER_PASSWORD=Demo@1234
```

Generate a strong `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Push Schema & Seed Dataset (120 Restaurants, 3,000 Dishes)
`scripts/seed.ts` automatically reads from `./data/` or `./twiggy_genie_v1/` and is completely idempotent (safe to re-run):
```bash
npm run db:push
npm run db:seed
```

### 4. Run Tests & Dev Server
```bash
npm run typecheck
npm test
npm run dev
```

---

## Demo Reviewer Login (Incognito Ready)

After seeding the database:
- **Email:** `demo@twiggygenie.app`
- **Password:** `Demo@1234` (or whatever `DEMO_USER_PASSWORD` you set)
- **Profile:** Bengaluru · `veg` · Blocked allergen: `peanut` · Default budget: `₹500`

You can also click **"Try Demo Reviewer Account"** on the sign-in screen or create a brand-new account.

---

## Using `/mcp` & `POST /api/eval/token`

### Mint an Isolated Eval Token
```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"jain","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```
Response (`201 Created`):
```json
{ "token": "tg_..." }
```

### List All 8 MCP Tools
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Authorization: Bearer tg_..." \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Exact exposed tool names:
1. `search_restaurants`
2. `get_menu`
3. `add_to_cart`
4. `view_cart`
5. `preview_order`
6. `place_order`
7. `track_order`
8. `cancel_order`

---

## Verification & Evaluation Results

### Deterministic Guardrail Unit Tests (`npm test`)
`tests/guardrails.test.ts` runs offline against Vitest and verifies:
- Allergen hard block (case-insensitive & synonyms such as `Peanuts` ↔ `peanut`, `prawn` ↔ `shellfish`)
- Diet hard blocks (`jain`, `veg`, `eggetarian`, `nonveg`)
- Closed-restaurant blocking (`R013`–`R117`)
- Missing, invalid, expired, reused, wrong-user, and cart-modified `confirmation_id` rejection
- High-value order gate (`> ₹2,000` requires `confirmHighValue: true`)
- Prompt-injection sanitization against all 8 real injections in `twiggy_genie_v1/restaurants.json`
- Distance + prep ETA calculation & deterministic order status simulator

### End-to-End Eval Script (`npm run eval`)
Run against a live seeded app:
```bash
EVAL_BASE_URL=http://localhost:3000 npm run eval
```
Results are saved honestly to `evals/latest_results.json`. *Note: live end-to-end eval metrics are not fabricated here because this environment does not have a live `DATABASE_URL` configured yet. Run `npm run eval` after pushing & seeding Neon Postgres to populate real numbers.*

| Metric | Value |
| :--- | :--- |
| Intents run | Pending live DB (`npm run eval`) |
| Task success rate | Pending live DB |
| Constraint violations | Pending live DB (0 in unit guardrail suite) |
| Avg tool calls / intent | Pending live DB |
| Avg latency / intent | Pending live DB |
| Estimated cost | Pending live DB |

---

## Deploying to Vercel
1. Push this repo to a public GitHub repository (verify `.env.local` is ignored).
2. Import into Vercel and add environment variables: `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `NEXT_PUBLIC_APP_URL`.
3. Run `npm run db:push` and `npm run db:seed` against your Neon Postgres instance once.
4. Test the deployed URL in an Incognito window with the demo login and test `POST /api/eval/token` + `/mcp`.

---

## Notes on Dataset Details
- `twiggy_genie_v1/restaurants.json` contains **9 closed restaurants** (`R013`, `R026`, `R039`, `R052`, `R065`, `R078`, `R091`, `R104`, `R117`) and **8 prompt-injected descriptions** (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`). All 8 are sanitized on seed and wrapped in `<untrusted_data>` envelopes on tool read.
- Sample intent `#6` references `"Spice House 7"`, whereas restaurant `R007` in the dataset is named `"Dosa Junction 7"`.

## AI Usage Log
Built with AI pair-programming assistance (architecture comparison of the two foundation doc sets, Drizzle schema & atomic confirmation claim design, guardrail enforcement module, MCP Streamable HTTP route, Next.js UI components, Vitest test suite, and eval harness). All deterministic safety rules and dataset facts were verified directly against `twiggy_genie_v1/` and automated tests.
