"use client";

import React, { useState } from "react";
import { ShieldCheck, Sparkles, UtensilsCrossed } from "lucide-react";
import { CITIES, DIETS, DIET_LABELS, type Diet } from "@/lib/constants";
import type { PublicUserProfile } from "./ProfileDrawer";

interface AuthGateProps {
  onAuthenticated: (user: PublicUserProfile) => void;
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState<Diet>("veg");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { email, password }
          : { email, password, name, city, diet, address: `Central ${city}` };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Authentication failed.");
        return;
      }
      onAuthenticated(data.user);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const loginDemo = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "demo@twiggygenie.app",
          password: "Demo@1234",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.message ??
            "Demo user not found yet. Run npm run db:seed after configuring DATABASE_URL."
        );
        return;
      }
      onAuthenticated(data.user);
    } catch {
      setError("Network error while logging in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-porcelain flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-card bg-white border border-sand p-7 shadow-sm">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="h-10 w-10 rounded-xl bg-saffron flex items-center justify-center text-white">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink">
              Twiggy Genie
            </h1>
            <p className="text-xs text-slate-muted">
              Order food from any AI assistant, over MCP
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-basil font-medium">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Code-enforced diet, allergen & ₹2,000 confirmation guardrails.
        </div>

        {/* Mode toggle */}
        <div className="mt-5 grid grid-cols-2 rounded-full bg-porcelain p-1 border border-sand">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-full py-1.5 text-xs font-semibold transition-colors ${
              mode === "login"
                ? "bg-white text-ink shadow-sm"
                : "text-slate-muted"
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`rounded-full py-1.5 text-xs font-semibold transition-colors ${
              mode === "signup"
                ? "bg-white text-ink shadow-sm"
                : "text-slate-muted"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-crimson">
              {error}
            </div>
          )}

          {mode === "signup" && (
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm focus:border-saffron outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm focus:border-saffron outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={mode === "signup" ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm focus:border-saffron outline-none"
            />
          </div>

          {mode === "signup" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  City
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm bg-white focus:border-saffron outline-none"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Diet
                </label>
                <select
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as Diet)}
                  className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm bg-white focus:border-saffron outline-none"
                >
                  {DIETS.map((d) => (
                    <option key={d} value={d}>
                      {DIET_LABELS[d]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-saffron hover:bg-saffron-hover text-white font-semibold text-sm py-3 transition-colors min-h-[44px]"
          >
            {loading
              ? "Please wait…"
              : mode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-sand text-center">
          <button
            type="button"
            disabled={loading}
            onClick={loginDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-saffron/40 bg-saffron-wash hover:bg-saffron hover:text-white text-saffron-hover font-semibold text-xs py-2.5 transition-colors min-h-[40px]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Try Demo Reviewer Account (Veg · No Peanuts)
          </button>
          <p className="mt-2 text-[11px] text-slate-muted font-mono">
            demo@twiggygenie.app / Demo@1234
          </p>
        </div>
      </div>
    </div>
  );
}
