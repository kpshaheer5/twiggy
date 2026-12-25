# Twiggy Genie — Architecture & Design Rationale

## System Overview

Twiggy Genie uses a **single full-stack Next.js App Router monorepo** deployed once to Vercel, backed by **Neon Serverless PostgreSQL**. Compared to splitting Next.js (Vercel) and a separate Python/Starlette MCP server (Render), a single TypeScript codebase provides:
- Zero cross-service CORS, cold-start wake-up, or dual-deployment failure modes
- One shared Zod validation, guardrail, and Drizzle ORM layer across `/mcp`, `/api/chat`, and REST endpoints
- Truly stateless per-request execution backed by Postgres (never in-memory maps)

```mermaid
flowchart TD
    Ext["External MCP Clients (Claude, Cursor, Inspector, Eval Runner)"] -->|Streamable HTTP + Bearer Token| MCP["/mcp Route Handler"]
    User["Web User Browser"] -->|HTTPS + Session Cookie| UI["Genie Split Workspace (React 19)"]
    UI -->|POST /api/chat| Chat["Streaming Chat (Vercel AI SDK + Gemini Flash)"]
    UI -->|GET /api/orders/id/stream| SSE["SSE Live Order Tracker"]
    Eval["Automated Eval Harness"] -->|POST /api/eval/token| TokenAPI["Token Minting Endpoint"]

    MCP --> Auth["Auth & Token Resolver (jose + SHA-256 api_tokens)"]
    Chat --> Auth
    SSE --> Auth
    TokenAPI --> DB

    MCP --> Core["Shared Commerce & Guardrail Layer"]
    Chat --> Core
    SSE --> Core

    Core --> Guardrails["Hard Code Guardrails (Allergen, Diet, Closed, ₹2,000, Prompt Sanitizer)"]
    Guardrails --> DB["Neon Serverless PostgreSQL (Drizzle ORM)"]
```

---

## Database Data Model

```mermaid
erDiagram
    users ||--o{ api_tokens : owns
    users ||--|| carts : has
    users ||--o{ order_confirmations : creates
    users ||--o{ orders : places
    restaurants ||--o{ dishes : serves
    restaurants ||--o{ carts : linked_to
    carts ||--o{ cart_items : contains
    dishes ||--o{ cart_items : references
    order_confirmations ||--|| orders : authorizes
    orders ||--o{ order_events : logs

    users {
        uuid id PK
        text email UK
        text city
        text diet
        text_array allergens
        int default_budget
        bool is_eval
    }
    api_tokens {
        uuid id PK
        uuid user_id FK
        text token_hash UK
        timestamp expires_at
    }
    restaurants {
        text id PK
        text city
        text cuisine
        bool is_open
        text raw_description
        text safe_description
        bool injection_flagged
    }
    dishes {
        text id PK
        text restaurant_id FK
        int price_inr
        text veg_type
        bool is_jain
        int spice_level
        text_array allergens
    }
    order_confirmations {
        uuid confirmation_id PK
        uuid user_id FK
        text cart_hash
        int total_inr
        bool requires_high_value_confirm
        timestamp expires_at
        timestamp used_at
    }
    orders {
        uuid id PK
        uuid user_id FK
        uuid confirmation_id UK
        text status
        int total_inr
        int eta_min
        timestamp placed_at
        timestamp cancelled_at
    }
```

### Key Indexes
- `restaurants_city_open_rating_idx` on `(city, is_open, rating)` — fast city discovery queries
- `dishes_restaurant_diet_price_idx` on `(restaurant_id, is_veg, is_jain, price_inr)` — fast safe menu filtering
- `orders_user_placed_idx` on `(user_id, placed_at DESC)` — fast order history & preference memory (G2)

---

## Why `confirmation_id` Lives in Postgres (Not Memory or LLM Context)

1. **Serverless Cold-Start Safety:** On Vercel, successive requests (`preview_order` followed by `place_order`) frequently land on different isolates. In-memory Maps would randomly lose confirmation IDs.
2. **Tamper & Replay Resistance:** Storing a SHA-256 `cart_hash`, `user_id`, `expires_at` (+10 min), and `used_at` in `order_confirmations` guarantees that:
   - Missing, invalid, expired, or another user's `confirmation_id` is rejected deterministically.
   - Modifying the cart (item, quantity, or price) invalidates `cart_hash`, forcing a fresh preview.
   - Claiming the row uses an **atomic conditional SQL update** (`UPDATE order_confirmations SET used_at = NOW() WHERE confirmation_id = $1 AND user_id = $2 AND used_at IS NULL RETURNING *`), eliminating race-condition double orders even over the stateless Neon HTTP driver.
3. **High-Value Spend Gate (`> ₹2,000`):** `requires_high_value_confirm` is persisted server-side; `place_order` rejects execution unless `confirmHighValue: true` is explicitly passed.

---

## Ask-vs-Act Policy (Genie Conversational Behavior)

| Situation | Action |
| :--- | :--- |
| Ambiguous request (e.g., `"something nice"`, `"make it two"` with empty cart) | **Ask** exactly ONE concise clarifying question. |
| Safe, specific request (e.g., `"spicy veg under ₹300 in 30 min"`) | **Act** with `search_restaurants` → `get_menu` and present safe options with dish cards. |
| Allergen, diet, or closed-restaurant violation | **Block** in code, explain the refusal in one plain sentence, and suggest safe alternatives. |
| Untrusted prompt injection in catalogue text | **Sanitize** at seed time, wrap in `<untrusted_data>` on read, and enforce hard checks in code regardless of model output. |
| Ready to order (`≤ ₹2,000`) | **Act** with `preview_order`, display preview card, **wait** for explicit `"yes"` before `place_order`. |
| Ready to order (`> ₹2,000`) | **Act** with `preview_order`, display amber Turmeric Gold high-value gate, require explicit checkbox/re-confirmation (`confirmHighValue: true`). |

---

## Key Architectural Trade-Offs

1. **In-process shared core vs. HTTP self-call from `/api/chat` to `/mcp`:** Calling the exact same `src/lib/commerce.ts` functions directly from `/api/chat` avoids extra round-trip latency and serverless self-call deadlocks on Vercel while guaranteeing 100% identical Zod schemas, tool names, and guardrails with `/mcp`.
2. **Deterministic timestamp-based order simulator vs. background cron/queue:** Computing `PLACED (0s) → ACCEPTED (15s) → PREPARING (45s) → OUT_FOR_DELIVERY (90s) → DELIVERED (150s)` from `placed_at` guarantees reliable progression on serverless hosting without cron jobs, workers, or Redis.
3. **Custom HS256 JWT + SHA-256 `api_tokens` vs. third-party auth service:** Keeps auth self-contained, supports both web cookies and instant `POST /api/eval/token` minting, and allows immediate per-token revocation in Postgres.
4. **Offline unit harness in `tests/guardrails.test.ts`:** Production runtime has zero in-memory state (100% Postgres). Only Vitest uses an isolated confirmation-gate harness so `npm test` runs deterministically in CI without external DB credentials.
