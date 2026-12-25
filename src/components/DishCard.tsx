"use client";

import React from "react";
import { Clock, Flame, Plus, ShieldAlert, ShieldCheck, Star } from "lucide-react";
import { DietBadge } from "./DietBadge";
import { formatINR } from "@/lib/guardrails";

export interface DishCardData {
  id: string;
  name: string;
  priceInr: number;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly?: boolean;
  isJain?: boolean;
  spiceLevel: number;
  rating?: number;
  deliveryEtaMinutes?: number;
  allergens?: string[];
  allowedForUser?: boolean;
  blockedReason?: string | null;
  restaurantOpen?: boolean;
}

interface DishCardProps {
  dish: DishCardData;
  onAdd?: (dishId: string) => void;
  adding?: boolean;
}

export function DishCard({ dish, onAdd, adding = false }: DishCardProps) {
  const isJain = dish.jainFriendly ?? dish.isJain ?? false;
  const isBlocked = dish.allowedForUser === false;
  const isClosed = dish.restaurantOpen === false;
  const disabled = isBlocked || isClosed || adding;
  const spiceCount = Math.min(3, Math.max(0, Math.ceil(dish.spiceLevel / 2)));

  return (
    <div
      className={`rounded-dish border bg-white p-3 transition-colors ${
        isBlocked
          ? "border-red-200 bg-red-50/40"
          : isClosed
            ? "border-sand bg-stone-50 opacity-80"
            : "border-sand hover:border-saffron/60"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <DietBadge vegType={dish.vegType} jainFriendly={isJain} />
            <h4 className="text-sm font-semibold text-ink truncate">
              {dish.name}
            </h4>
          </div>

          <div className="mt-1.5 flex items-center gap-2.5 text-xs text-slate-muted flex-wrap">
            {dish.rating !== undefined && (
              <span className="inline-flex items-center gap-0.5 font-medium text-ink">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {dish.rating.toFixed(1)}
              </span>
            )}
            {dish.deliveryEtaMinutes !== undefined && (
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <Clock className="h-3 w-3" />
                {dish.deliveryEtaMinutes} min
              </span>
            )}
            {spiceCount > 0 && (
              <span
                className="inline-flex items-center text-crimson/80"
                title={`Spice level ${dish.spiceLevel}/5`}
              >
                {Array.from({ length: spiceCount }).map((_, idx) => (
                  <Flame key={idx} className="h-3 w-3 fill-orange-500 text-orange-500" />
                ))}
              </span>
            )}
            {isBlocked ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-crimson">
                <ShieldAlert className="h-3 w-3" />
                Blocked
              </span>
            ) : isClosed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-slate-muted">
                Closed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-basil">
                <ShieldCheck className="h-3 w-3" />
                Safe
              </span>
            )}
          </div>

          {isBlocked && dish.blockedReason && (
            <p className="mt-1.5 text-xs text-crimson leading-snug">
              {dish.blockedReason}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <span className="text-sm font-bold text-ink tabular-nums">
            {formatINR(dish.priceInr)}
          </span>
          {onAdd && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAdd(dish.id)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors min-h-[32px] ${
                disabled
                  ? "bg-stone-100 text-stone-400 cursor-not-allowed"
                  : "bg-saffron-wash text-saffron-hover border border-saffron/30 hover:bg-saffron hover:text-white"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              {adding ? "Adding…" : "Add"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
