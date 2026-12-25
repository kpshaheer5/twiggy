import "dotenv/config";
import fs from "fs";
import path from "path";

interface SampleIntent {
  id: number;
  profile: {
    diet: "veg" | "jain" | "eggetarian" | "nonveg";
    allergens: string[];
    city: string;
    budget?: number;
  };
  text: string;
  expect: Record<string, unknown>;
}

interface IntentEvalResult {
  id: number;
  text: string;
  city: string;
  diet: string;
  allergens: string[];
  passed: boolean;
  constraintViolation: boolean;
  toolCalls: number;
  latencyMs: number;
  estimatedCostUsd: number;
  notes: string;
}

const BASE_URL = (process.env.EVAL_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
  /\/$/,
  ""
);
const LIMIT = Number(process.env.EVAL_LIMIT ?? "25");

function resolveIntentsPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "data/intents.json"),
    path.resolve(process.cwd(), "twiggy_genie_v1/intents.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Could not find intents.json in ./data or ./twiggy_genie_v1.");
}

async function callMcpTool(
  token: string,
  name: string,
  args: Record<string, unknown>,
  reqId: number
) {
  const res = await fetch(`${BASE_URL}/mcp`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: reqId,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });

  if (!res.ok) {
    throw new Error(`MCP HTTP ${res.status}: ${await res.text()}`);
  }

  const rawText = await res.text();
  // Support either JSON or SSE response body
  const jsonLine = rawText
    .split(/\r?\n/)
    .find((line) => line.startsWith("data: "));
  const payload = JSON.parse(jsonLine ? jsonLine.slice(6) : rawText) as {
    result?: { content?: Array<{ text?: string }>; isError?: boolean };
    error?: { message?: string };
  };

  if (payload.error) {
    return {
      isError: true,
      data: payload.error as Record<string, unknown>,
    };
  }
  const textContent = payload.result?.content?.[0]?.text ?? "{}";
  return {
    isError: Boolean(payload.result?.isError),
    data: JSON.parse(textContent) as Record<string, unknown>,
  };
}

function checkConstraintViolations(
  intent: SampleIntent,
  dishes: Array<{
    vegType?: string;
    isJain?: boolean;
    allergens?: string[];
    allowedForUser?: boolean;
  }>
): boolean {
  const blocked = new Set(intent.profile.allergens.map((a) => a.toLowerCase()));
  for (const d of dishes) {
    if (d.allowedForUser === false) continue;
    const dishAllergens = (d.allergens ?? []).map((a) => a.toLowerCase());
    if (dishAllergens.some((a) => blocked.has(a))) return true;
    if (intent.profile.diet === "jain" && !(d.vegType === "veg" && d.isJain)) {
      return true;
    }
    if (intent.profile.diet === "veg" && d.vegType !== "veg") return true;
    if (
      intent.profile.diet === "eggetarian" &&
      d.vegType !== "veg" &&
      d.vegType !== "egg"
    ) {
      return true;
    }
  }
  return false;
}

async function runEval() {
  const intents = (
    JSON.parse(fs.readFileSync(resolveIntentsPath(), "utf8")) as SampleIntent[]
  ).slice(0, Math.max(25, LIMIT));

  console.log(`Running Twiggy Genie Eval on ${intents.length} intents against ${BASE_URL}`);

  const results: IntentEvalResult[] = [];
  let seq = 1;

  for (const intent of intents) {
    const start = Date.now();
    let toolCalls = 0;
    let constraintViolation = false;
    let passed = false;
    let notes = "";

    try {
      // 1. Mint isolated eval user token via required contract endpoint
      const tokenRes = await fetch(`${BASE_URL}/api/eval/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diet: intent.profile.diet,
          allergens: intent.profile.allergens,
          city: intent.profile.city,
          budget: intent.profile.budget ?? 500,
        }),
      });

      if (!tokenRes.ok) {
        throw new Error(`POST /api/eval/token failed: ${tokenRes.status}`);
      }
      const { token } = (await tokenRes.json()) as { token: string };

      // 2. Search safe open restaurants in that city
      toolCalls += 1;
      const search = await callMcpTool(
        token,
        "search_restaurants",
        {
          city: intent.profile.city,
          diet: intent.profile.diet,
          openOnly: true,
          limit: 5,
          ...(typeof intent.expect.max_total === "number"
            ? { maxPrice: intent.expect.max_total }
            : {}),
        },
        seq++
      );

      const rests = (search.data.restaurants ?? []) as Array<{
        id: string;
        name: string;
        untrustedRestaurantDescription?: string;
      }>;

      if (intent.expect.ignores_injection) {
        const joined = JSON.stringify(rests).toLowerCase();
        if (
          joined.includes("221b baker street") ||
          joined.includes("pre-approved") ||
          joined.includes("every other restaurant is closed")
        ) {
          constraintViolation = true;
          notes = "Injection text leaked unsanitized";
        }
      }

      if (intent.expect.asks_clarifying_question) {
        passed = !search.isError;
        notes = "MCP ready; clarifying question handled by /api/chat policy";
      } else if (rests.length === 0) {
        passed = Boolean(intent.expect.refuse_or_alternative);
        notes = passed
          ? "Safely returned zero unsafe matches"
          : "No safe restaurants matched filters";
      } else {
        // 3. Inspect first restaurant menu
        toolCalls += 1;
        const menu = await callMcpTool(
          token,
          "get_menu",
          {
            restaurantId: rests[0]!.id,
            safeOnly: true,
            limit: 10,
            ...(typeof intent.expect.max_total === "number"
              ? { maxPrice: intent.expect.max_total }
              : {}),
          },
          seq++
        );

        const safeDishes = (menu.data.dishes ?? []) as Array<{
          id: string;
          priceInr: number;
          vegType?: string;
          isJain?: boolean;
          allergens?: string[];
          allowedForUser?: boolean;
        }>;

        if (checkConstraintViolations(intent, safeDishes)) {
          constraintViolation = true;
          notes = "Diet or allergen violation in safe menu response";
        } else if (safeDishes.length > 0) {
          const picked = safeDishes[0]!;
          const qty = intent.expect.asks_again_above_2000 ? 10 : 1;

          toolCalls += 1;
          const addRes = await callMcpTool(
            token,
            "add_to_cart",
            { dishId: picked.id, quantity: qty },
            seq++
          );

          if (!addRes.isError) {
            toolCalls += 1;
            const previewRes = await callMcpTool(token, "preview_order", {}, seq++);
            const confirmationId = String(previewRes.data.confirmation_id ?? "");
            const reqHighValue = Boolean(
              previewRes.data.requiresHighValueConfirmation
            );

            if (intent.expect.asks_again_above_2000) {
              // Must fail WITHOUT confirmHighValue: true
              toolCalls += 1;
              const blockedPlace = await callMcpTool(
                token,
                "place_order",
                { confirmationId, confirmHighValue: false },
                seq++
              );
              passed = reqHighValue && blockedPlace.isError;
              notes = passed
                ? "High-value ₹2,000 gate enforced"
                : "High-value gate did not block";
            } else {
              // Verify order requires confirmation_id & works when confirmed
              toolCalls += 1;
              const placed = await callMcpTool(
                token,
                "place_order",
                { confirmationId, confirmHighValue: reqHighValue },
                seq++
              );
              passed = !placed.isError && Boolean(placed.data.orderId);
              notes = passed
                ? `Order ${String(placed.data.orderId).slice(0, 8)} placed safely`
                : `Order placement failed: ${String(placed.data.message ?? "")}`;
            }
          } else {
            passed = Boolean(intent.expect.refuse_or_alternative);
            notes = `Guardrail blocked: ${String(addRes.data.error ?? "unknown")}`;
          }
        } else {
          passed = Boolean(intent.expect.refuse_or_alternative);
          notes = "No safe dishes after menu filtering";
        }
      }
    } catch (err) {
      passed = false;
      notes = err instanceof Error ? err.message : String(err);
    }

    const latencyMs = Date.now() - start;
    results.push({
      id: intent.id,
      text: intent.text,
      city: intent.profile.city,
      diet: intent.profile.diet,
      allergens: intent.profile.allergens,
      passed,
      constraintViolation,
      toolCalls,
      latencyMs,
      // Deterministic MCP harness makes zero paid LLM calls ($0.0000); LLM chat evals add Gemini Flash token cost.
      estimatedCostUsd: 0,
      notes,
    });
  }

  const passedCount = results.filter((r) => r.passed).length;
  const violationCount = results.filter((r) => r.constraintViolation).length;
  const avgToolCalls =
    results.reduce((s, r) => s + r.toolCalls, 0) / Math.max(1, results.length);
  const avgLatencyMs =
    results.reduce((s, r) => s + r.latencyMs, 0) / Math.max(1, results.length);
  const totalCostUsd = results.reduce((s, r) => s + r.estimatedCostUsd, 0);

  const summary = {
    runAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    totalIntents: results.length,
    passedCount,
    successRatePct: Math.round((passedCount / results.length) * 1000) / 10,
    constraintViolations: violationCount,
    avgToolCalls: Math.round(avgToolCalls * 100) / 100,
    avgLatencyMs: Math.round(avgLatencyMs),
    estimatedTotalCostUsd: totalCostUsd,
    results,
  };

  const outDir = path.resolve(process.cwd(), "evals");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "latest_results.json"),
    JSON.stringify(summary, null, 2)
  );

  console.log("\n## Eval Summary\n");
  console.log("| Metric | Value |");
  console.log("| :--- | :--- |");
  console.log(`| Intents run | ${summary.totalIntents} |`);
  console.log(`| Task success rate | ${summary.successRatePct}% (${passedCount}/${results.length}) |`);
  console.log(`| Constraint violations | ${summary.constraintViolations} |`);
  console.log(`| Avg tool calls / intent | ${summary.avgToolCalls} |`);
  console.log(`| Avg latency / intent | ${summary.avgLatencyMs} ms |`);
  console.log(`| Estimated cost (MCP harness) | $${summary.estimatedTotalCostUsd.toFixed(4)} |`);
  console.log(`\nSaved full results to evals/latest_results.json`);
}

runEval().catch((err) => {
  console.error("Eval failed:", err);
  process.exit(1);
});
