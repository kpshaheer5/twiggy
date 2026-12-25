"use client";

import React, { useEffect, useState } from "react";
import { Check, Clock, XCircle } from "lucide-react";
import { formatINR } from "@/lib/guardrails";
import type { OrderStatus } from "@/lib/constants";

export interface TrackedOrderData {
  orderId: string;
  restaurantId: string;
  restaurantName: string;
  status: OrderStatus;
  cancellable: boolean;
  elapsedSeconds: number;
  totalInr: number;
  etaMin: number;
  deliveryAddress: string;
  placedAt: string;
  cancelledAt: string | null;
  items: Array<{
    dishId: string;
    name: string;
    quantity: number;
    lineTotalInr: number;
  }>;
  timeline: Array<{
    status: Exclude<OrderStatus, "CANCELLED">;
    message: string;
    at: string;
    reached: boolean;
  }>;
}

const STEP_LABELS: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "On the way",
  DELIVERED: "Delivered",
};

interface OrderStatusStepperProps {
  initialOrder: TrackedOrderData;
  onCancel?: (orderId: string) => Promise<void>;
  onUpdated?: (order: TrackedOrderData) => void;
}

export function OrderStatusStepper({
  initialOrder,
  onCancel,
  onUpdated,
}: OrderStatusStepperProps) {
  const [order, setOrder] = useState<TrackedOrderData>(initialOrder);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder.orderId, initialOrder.status]);

  // G3: Subscribe to SSE live status updates
  useEffect(() => {
    if (order.status === "DELIVERED" || order.status === "CANCELLED") {
      return;
    }

    const es = new EventSource(`/api/orders/${order.orderId}/stream`);
    es.addEventListener("status", (evt) => {
      try {
        const next = JSON.parse((evt as MessageEvent).data) as TrackedOrderData;
        setOrder(next);
        onUpdated?.(next);
      } catch {
        // Ignore malformed frame
      }
    });
    es.onerror = () => {
      es.close();
    };

    return () => {
      es.close();
    };
  }, [order.orderId, order.status]);

  const handleCancel = async () => {
    if (!onCancel) return;
    setCancelling(true);
    try {
      await onCancel(order.orderId);
    } finally {
      setCancelling(false);
    }
  };

  const isCancelled = order.status === "CANCELLED";
  const isDelivered = order.status === "DELIVERED";

  return (
    <div className="my-2 rounded-card border border-sand bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isCancelled
                  ? "bg-red-50 text-crimson border border-red-200"
                  : isDelivered
                    ? "bg-emerald-50 text-basil border border-emerald-200"
                    : "bg-saffron-wash text-saffron-hover border border-saffron/30"
              }`}
            >
              {!isCancelled && !isDelivered && (
                <span className="h-1.5 w-1.5 rounded-full bg-saffron animate-pulse" />
              )}
              {order.status.replace(/_/g, " ")}
            </span>
            <span className="font-mono text-[11px] text-slate-muted">
              #{order.orderId.slice(0, 8)}
            </span>
          </div>
          <h4 className="mt-1.5 text-sm font-bold text-ink">
            {order.restaurantName}
          </h4>
          <p className="text-xs text-slate-muted tabular-nums">
            {order.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")} ·{" "}
            <span className="font-semibold text-ink">
              {formatINR(order.totalInr)}
            </span>
          </p>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-muted tabular-nums shrink-0">
          <Clock className="h-3.5 w-3.5" />
          {order.etaMin} min
        </span>
      </div>

      {/* 5-step connected progress bar */}
      {isCancelled ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-crimson font-medium">
          <XCircle className="h-4 w-4 shrink-0" />
          This order was cancelled.
        </div>
      ) : (
        <div className="mt-4">
          <div className="grid grid-cols-5 gap-1">
            {order.timeline.map((step, idx) => {
              const isCurrent = step.status === order.status && !isDelivered;
              return (
                <div key={step.status} className="flex flex-col items-center text-center">
                  <div className="relative flex items-center w-full justify-center">
                    {idx > 0 && (
                      <div
                        className={`absolute right-1/2 top-1/2 -translate-y-1/2 h-0.5 w-full ${
                          step.reached ? "bg-basil" : "bg-sand"
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-all ${
                        step.reached
                          ? isCurrent
                            ? "border-saffron bg-saffron text-white ring-4 ring-saffron/20"
                            : "border-basil bg-basil text-white"
                          : "border-sand bg-white text-slate-muted"
                      }`}
                    >
                      {step.reached && !isCurrent ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                  </div>
                  <span
                    className={`mt-1.5 text-[10px] font-semibold leading-tight ${
                      step.reached ? "text-ink" : "text-slate-muted"
                    }`}
                  >
                    {STEP_LABELS[step.status] ?? step.status}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2.5 text-[11px] text-slate-muted text-center">
            {order.timeline.filter((s) => s.reached).slice(-1)[0]?.message ??
              "Updating live…"}
          </p>
        </div>
      )}

      {order.cancellable && onCancel && !isCancelled && (
        <div className="mt-3 pt-2.5 border-t border-sand flex justify-end">
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancel}
            className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-crimson hover:bg-red-50 transition-colors"
          >
            {cancelling ? "Cancelling…" : "Cancel Order"}
          </button>
        </div>
      )}
    </div>
  );
}
