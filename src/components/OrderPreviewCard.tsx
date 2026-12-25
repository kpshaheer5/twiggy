"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, MapPin, ShieldCheck } from "lucide-react";
import { formatINR } from "@/lib/guardrails";
import { DietBadge } from "./DietBadge";

export interface OrderPreviewData {
  confirmation_id: string;
  confirmationId?: string;
  expiresAt: string;
  restaurantId: string;
  restaurantName: string;
  deliveryAddress: string;
  items: Array<{
    dishId: string;
    name: string;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
    vegType: "veg" | "egg" | "nonveg";
    jainFriendly: boolean;
  }>;
  subtotalInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  deliveryEtaMinutes: number;
  requiresHighValueConfirmation: boolean;
  warning: string | null;
}

interface OrderPreviewCardProps {
  preview: OrderPreviewData;
  onConfirm: (confirmationId: string, confirmHighValue: boolean) => Promise<void>;
  onEdit: () => void;
  submitting?: boolean;
}

export function OrderPreviewCard({
  preview,
  onConfirm,
  onEdit,
  submitting = false,
}: OrderPreviewCardProps) {
  const [highValueAck, setHighValueAck] = useState(false);
  const confirmId = preview.confirmation_id || preview.confirmationId || "";
  const needsAck = preview.requiresHighValueConfirmation;

  return (
    <div
      className={`my-2 rounded-card border-2 bg-white p-4 shadow-sm ${
        needsAck ? "border-turmeric" : "border-saffron/50"
      }`}
    >
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-sand">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-basil" />
            Order Preview · Confirmation Required
          </div>
          <h3 className="mt-1 text-base font-bold text-ink">
            {preview.restaurantName}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-muted">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              ETA {preview.deliveryEtaMinutes} min
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {preview.deliveryAddress}
            </span>
          </div>
        </div>
        <span className="font-mono text-[11px] rounded-full bg-mist px-2.5 py-1 text-slate-muted shrink-0">
          #{confirmId.slice(0, 8)}
        </span>
      </div>

      {needsAck && (
        <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-turmeric shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <p className="font-semibold">
              High-Value Order Gate ({formatINR(preview.totalInr)} &gt; ₹2,000)
            </p>
            <p className="mt-0.5">
              Please re-confirm below before placing this order.
            </p>
            <label className="mt-2 inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={highValueAck}
                onChange={(e) => setHighValueAck(e.target.checked)}
                className="h-4 w-4 rounded accent-turmeric"
              />
              I confirm placing this order for {formatINR(preview.totalInr)}.
            </label>
          </div>
        </div>
      )}

      {!needsAck && preview.warning && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-turmeric shrink-0" />
          {preview.warning}
        </div>
      )}

      <ul className="mt-3 space-y-2 text-sm">
        {preview.items.map((item) => (
          <li
            key={item.dishId}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2 min-w-0">
              <DietBadge vegType={item.vegType} jainFriendly={item.jainFriendly} />
              <span className="font-medium text-ink truncate">
                {item.quantity} × {item.name}
              </span>
            </span>
            <span className="tabular-nums font-medium text-ink shrink-0">
              {formatINR(item.lineTotalInr)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 pt-3 border-t border-sand space-y-1 text-xs text-slate-muted">
        <div className="flex justify-between">
          <span>Item subtotal</span>
          <span className="tabular-nums">{formatINR(preview.subtotalInr)}</span>
        </div>
        <div className="flex justify-between">
          <span>Delivery fee</span>
          <span className="tabular-nums">{formatINR(preview.deliveryFeeInr)}</span>
        </div>
        <div className="flex justify-between pt-1.5 text-sm font-bold text-ink">
          <span>Total to pay</span>
          <span className="tabular-nums">{formatINR(preview.totalInr)}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onEdit}
          disabled={submitting}
          className="flex-1 rounded-full border border-sand bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:bg-porcelain transition-colors min-h-[44px]"
        >
          Edit Cart
        </button>
        <button
          type="button"
          disabled={submitting || (needsAck && !highValueAck)}
          onClick={() => onConfirm(confirmId, needsAck ? highValueAck : false)}
          className={`flex-[1.5] inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold text-white transition-colors min-h-[44px] ${
            submitting || (needsAck && !highValueAck)
              ? "bg-stone-300 cursor-not-allowed"
              : needsAck
                ? "bg-turmeric hover:bg-amber-700"
                : "bg-saffron hover:bg-saffron-hover"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting ? "Placing Order…" : "Confirm & Place Order"}
        </button>
      </div>
    </div>
  );
}
