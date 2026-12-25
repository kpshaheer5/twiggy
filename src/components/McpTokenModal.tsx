"use client";

import React, { useState } from "react";
import { Check, Copy, KeyRound, X } from "lucide-react";

interface McpTokenModalProps {
  open: boolean;
  onClose: () => void;
}

export function McpTokenModal({ open, onClose }: McpTokenModalProps) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://your-app.vercel.app";
  const mcpEndpoint = `${origin}/mcp`;

  const mint = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/token", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Could not mint MCP token.");
        return;
      }
      setToken(data.token);
    } catch {
      setError("Network error while minting token.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const curlSnippet = `curl -X POST ${mcpEndpoint} \\
  -H "Authorization: Bearer ${token ?? "<YOUR_TOKEN>"}" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-card bg-white border border-sand shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-sand">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-saffron" />
            <h2 className="text-base font-bold text-ink">
              Connect External AI Assistants (MCP)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-porcelain text-slate-muted"
            aria-label="Close MCP modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-muted leading-relaxed">
            Mint a personal Bearer token scoped strictly to your account, diet,
            and allergen profile. Use it with Claude Desktop, Cursor, or MCP
            Inspector over Streamable HTTP.
          </p>

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted mb-1">
              Remote MCP Endpoint
            </div>
            <div className="rounded-xl bg-porcelain border border-sand px-3 py-2 font-mono text-xs text-ink break-all">
              {mcpEndpoint}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-crimson">
              {error}
            </div>
          )}

          {token ? (
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted mb-1">
                  Your Bearer Token (shown once)
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded-xl bg-mist border border-sand px-3 py-2 font-mono text-xs text-ink break-all">
                    {token}
                  </code>
                  <button
                    type="button"
                    onClick={() => copy(token)}
                    className="inline-flex items-center gap-1 rounded-xl bg-saffron hover:bg-saffron-hover text-white px-3 py-2 text-xs font-semibold shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted mb-1">
                  Quick Test (curl)
                </div>
                <pre className="rounded-xl bg-ink text-stone-100 p-3 font-mono text-[11px] overflow-x-auto leading-relaxed">
                  {curlSnippet}
                </pre>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={loading}
              onClick={mint}
              className="w-full rounded-full bg-saffron hover:bg-saffron-hover text-white font-semibold text-sm py-3 transition-colors min-h-[44px]"
            >
              {loading ? "Generating Token…" : "Generate New MCP Token"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
