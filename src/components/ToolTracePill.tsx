"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  Wrench,
} from "lucide-react";

interface ToolTracePillProps {
  toolName: string;
  args: unknown;
  result?: unknown;
  state: "call" | "partial-call" | "result";
}

function summarizeResult(toolName: string, result: unknown, state: string): {
  label: string;
  isError: boolean;
} {
  if (state !== "result") {
    return { label: "running…", isError: false };
  }
  if (!result || typeof result !== "object") {
    return { label: "done", isError: false };
  }
  const r = result as Record<string, unknown>;
  if (r.ok === false || r.error || r.errorCode) {
    const code = String(r.errorCode ?? r.error ?? "blocked");
    return { label: `blocked: ${code.toLowerCase().replace(/_/g, " ")}`, isError: true };
  }
  if (toolName === "search_restaurants") {
    return { label: `${String(r.count ?? 0)} matches`, isError: false };
  }
  if (toolName === "get_menu") {
    return { label: `${String(r.totalDishes ?? 0)} dishes`, isError: false };
  }
  if (toolName === "add_to_cart") {
    const added = r.added as Record<string, unknown> | undefined;
    return {
      label: added?.name ? `added ${String(added.name)}` : "cart updated",
      isError: false,
    };
  }
  if (toolName === "view_cart") {
    return {
      label: `${String(r.itemCount ?? 0)} items · ₹${String(r.totalInr ?? 0)}`,
      isError: false,
    };
  }
  if (toolName === "preview_order") {
    const cid = String(r.confirmation_id ?? r.confirmationId ?? "");
    return {
      label: cid ? `confirm #${cid.slice(0, 6)}` : "preview ready",
      isError: false,
    };
  }
  if (toolName === "place_order") {
    return { label: `order ${String(r.status ?? "PLACED")}`, isError: false };
  }
  if (toolName === "track_order") {
    return { label: String(r.status ?? "tracked"), isError: false };
  }
  if (toolName === "cancel_order") {
    return { label: "cancelled", isError: false };
  }
  return { label: "done", isError: false };
}

export function ToolTracePill({
  toolName,
  args,
  result,
  state,
}: ToolTracePillProps) {
  const [expanded, setExpanded] = useState(false);
  const summary = summarizeResult(toolName, result, state);

  return (
    <div className="my-1.5 rounded-xl border border-sand bg-mist/90 text-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-mist transition-colors"
      >
        {state !== "result" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-saffron shrink-0" />
        ) : summary.isError ? (
          <ShieldAlert className="h-3.5 w-3.5 text-crimson shrink-0" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5 text-basil shrink-0" />
        )}
        <Wrench className="h-3 w-3 text-slate-muted shrink-0" />
        <span className="font-mono text-[11px] font-medium text-ink">
          {toolName}
        </span>
        <span className="text-slate-muted">·</span>
        <span
          className={`truncate font-medium ${
            summary.isError ? "text-crimson" : "text-slate-muted"
          }`}
        >
          {summary.label}
        </span>
        <span className="ml-auto text-slate-muted shrink-0">
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-sand bg-white px-3 py-2.5 space-y-2 font-mono text-[11px]">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-muted mb-1">
              Input
            </div>
            <pre className="overflow-x-auto rounded-lg bg-porcelain p-2 text-ink max-h-40">
              {JSON.stringify(args, null, 2)}
            </pre>
          </div>
          {state === "result" && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-muted mb-1">
                Output
              </div>
              <pre className="overflow-x-auto rounded-lg bg-porcelain p-2 text-ink max-h-56">
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
