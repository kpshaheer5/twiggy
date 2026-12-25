"use client";

import React, { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import {
  ALLERGEN_LABELS,
  CITIES,
  DIETS,
  DIET_LABELS,
  KNOWN_ALLERGENS,
  type Diet,
} from "@/lib/constants";

export interface PublicUserProfile {
  id: string;
  email: string;
  name: string;
  city: string;
  address: string;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
}

interface ProfileDrawerProps {
  open: boolean;
  user: PublicUserProfile;
  onClose: () => void;
  onSaved: (updated: PublicUserProfile) => void;
}

export function ProfileDrawer({
  open,
  user,
  onClose,
  onSaved,
}: ProfileDrawerProps) {
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(user.city);
  const [address, setAddress] = useState(user.address);
  const [diet, setDiet] = useState<Diet>(user.diet);
  const [allergens, setAllergens] = useState<string[]>(user.allergens);
  const [budget, setBudget] = useState(String(user.defaultBudget));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          city,
          address,
          diet,
          allergens,
          defaultBudget: Math.max(100, Number(budget) || 500),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Could not update profile.");
        return;
      }
      onSaved(data.user);
      onClose();
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white h-full shadow-xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-sand">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-basil" />
            <h2 className="text-base font-bold text-ink">
              Profile & Safety Guardrails
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-porcelain text-slate-muted"
            aria-label="Close profile drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-crimson">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm focus:border-saffron outline-none"
            />
          </div>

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
                Default Budget (₹)
              </label>
              <input
                type="number"
                min={100}
                step={50}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm tabular-nums focus:border-saffron outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Delivery Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-sand px-3 py-2.5 text-sm focus:border-saffron outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-2">
              Dietary Preference (Hard Server Block)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DIETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    diet === d
                      ? "border-saffron bg-saffron-wash text-saffron-hover"
                      : "border-sand bg-white text-ink hover:bg-porcelain"
                  }`}
                >
                  {DIET_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-2">
              Allergens to Hard-Block
            </label>
            <div className="flex flex-wrap gap-2">
              {KNOWN_ALLERGENS.map((a) => {
                const active = allergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() => toggleAllergen(a)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-crimson bg-red-50 text-crimson"
                        : "border-sand bg-white text-slate-muted hover:text-ink"
                    }`}
                  >
                    {active ? "✕ " : ""}
                    {ALLERGEN_LABELS[a] ?? a}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-slate-muted">
              Any dish containing selected allergens is deterministically blocked
              in both the web cart and remote `/mcp` tools.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-saffron hover:bg-saffron-hover text-white font-semibold text-sm py-3 transition-colors min-h-[44px]"
          >
            {saving ? "Saving…" : "Save Safety Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
