"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  History,
} from "lucide-react";
import { formatINR } from "@/lib/guardrails";
import { DietBadge } from "./DietBadge";
import { OrderStatusStepper, type TrackedOrderData } from "./OrderStatusStepper";

export interface CartData {
  restaurantId: string | null;
  restaurantName: string | null;
  restaurantIsOpen: boolean | null;
  openHours: string | null;
  distanceKm: number;
  prepTimeMinutes: number;
  travelTimeMinutes: number;
  deliveryEtaMinutes: number;
  items: Array<{
    dishId: string;
    name: string;
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
    vegType: "veg" | "egg" | "nonveg";
    jainFriendly: boolean;
    spiceLevel: number;
    allergens: string[];
  }>;
  itemCount: number;
  subtotalInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  defaultBudgetInr: number;
  exceedsDefaultBudget: boolean;
  requiresHighValueConfirmation: boolean;
}

interface CartRailProps {
  cart: CartData;
  orders: TrackedOrderData[];
  loadingPreview?: boolean;
  onUpdateQty: (dishId: string, quantity: number) => Promise<void>;
  onClearCart: () => Promise<void>;
  onPreviewOrder: () => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onOrderUpdated: (order: TrackedOrderData) => void;
  onQuickReorder?: (promptText: string) => void;
}

export function CartRail({
  cart,
  orders,
  loadingPreview = false,
  onUpdateQty,
  onClearCart,
  onPreviewOrder,
  onCancelOrder,
  onOrderUpdated,
  onQuickReorder,
}: CartRailProps) {
  const [tab, setTab] = useState<"cart" | "orders">("cart");
  const budgetPct = Math.min(
    100,
    cart.defaultBudgetInr > 0
      ? Math.round((cart.totalInr / cart.defaultBudgetInr) * 100)
      : 0
  );

  const activeOrder = orders.find(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
  );

  return (
    <div className="flex h-full flex-col bg-white border-l border-sand">
      {/* Header tabs */}
      <div className="flex items-center border-b border-sand px-4 h-12 shrink-0 gap-4">
        <button
          type="button"
          onClick={() => setTab("cart")}
          className={`relative h-full inline-flex items-center gap-1.5 text-sm font-semibold transition-colors ${
            tab === "cart" ? "text-ink" : "text-slate-muted hover:text-ink"
          }`}
        >
          <ShoppingBag className="h-4 w-4" />
          Live Cart
          {cart.itemCount > 0 && (
            <span className="rounded-full bg-saffron text-white text-[11px] font-bold px-1.5 py-0.5 leading-none tabular-nums">
              {cart.itemCount}
            </span>
          )}
          {tab === "cart" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-saffron rounded-t" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`relative h-full inline-flex items-center gap-1.5 text-sm font-semibold transition-colors ${
            tab === "orders" ? "text-ink" : "text-slate-muted hover:text-ink"
          }`}
        >
          <History className="h-4 w-4" />
          Orders
          {activeOrder && (
            <span className="h-2 w-2 rounded-full bg-saffron animate-pulse" />
          )}
          {tab === "orders" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-saffron rounded-t" />
          )}
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === "cart" ? (
          cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center px-4 py-12">
              <div className="h-12 w-12 rounded-2xl bg-saffron-wash flex items-center justify-center text-saffron mb-3">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-bold text-ink">Your cart is empty</h3>
              <p className="mt-1 text-xs text-slate-muted max-w-[240px]">
                Ask Genie for a meal matching your diet and budget, or tap Add on
                any safe dish card.
              </p>

              {/* G2 preference memory shortcut */}
              {orders[0] && onQuickReorder && (
                <button
                  type="button"
                  onClick={() =>
                    onQuickReorder(
                      `Order my usual from ${orders[0]!.restaurantName}: ${orders[0]!.items
                        .map((i) => `${i.quantity}x ${i.name}`)
                        .join(", ")}`
                    )
                  }
                  className="mt-4 rounded-full border border-saffron/30 bg-saffron-wash px-3.5 py-2 text-xs font-semibold text-saffron-hover hover:bg-saffron hover:text-white transition-colors"
                >
                  Your usual from {orders[0].restaurantName}?
                </button>
              )}

              {activeOrder && (
                <div className="mt-6 w-full text-left">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-muted mb-1">
                    Active Order
                  </div>
                  <OrderStatusStepper
                    initialOrder={activeOrder}
                    onCancel={onCancelOrder}
                    onUpdated={onOrderUpdated}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Restaurant summary */}
              <div className="rounded-dish border border-sand bg-porcelain/70 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-ink">
                      {cart.restaurantName}
                    </h3>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-muted tabular-nums">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          cart.restaurantIsOpen
                            ? "bg-emerald-50 text-basil border border-emerald-200"
                            : "bg-stone-200 text-slate-muted"
                        }`}
                      >
                        {cart.restaurantIsOpen ? "Open" : "Closed"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {cart.deliveryEtaMinutes} min ({cart.prepTimeMinutes}m
                        prep + {cart.travelTimeMinutes}m travel)
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="p-1.5 rounded-lg text-slate-muted hover:text-crimson hover:bg-red-50 transition-colors"
                    title="Clear cart"
                    aria-label="Clear cart"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Items */}
              <ul className="divide-y divide-sand">
                {cart.items.map((item) => (
                  <li key={item.dishId} className="py-3 first:pt-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <DietBadge
                            vegType={item.vegType}
                            jainFriendly={item.jainFriendly}
                          />
                          <span className="text-sm font-semibold text-ink truncate">
                            {item.name}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-muted tabular-nums">
                          {formatINR(item.unitPriceInr)} each
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="text-sm font-bold text-ink tabular-nums">
                          {formatINR(item.lineTotalInr)}
                        </span>
                        <div className="inline-flex items-center rounded-full border border-sand bg-porcelain">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(item.dishId, item.quantity - 1)
                            }
                            className="h-7 w-7 flex items-center justify-center text-ink hover:text-saffron transition-colors"
                            aria-label={`Decrease quantity of ${item.name}`}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(item.dishId, item.quantity + 1)
                            }
                            className="h-7 w-7 flex items-center justify-center text-ink hover:text-saffron transition-colors"
                            aria-label={`Increase quantity of ${item.name}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        ) : orders.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-muted">
            No orders placed yet. Your live tracking timeline will appear here
            once you confirm an order.
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <OrderStatusStepper
                key={order.orderId}
                initialOrder={order}
                onCancel={onCancelOrder}
                onUpdated={onOrderUpdated}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer totals & CTA */}
      {tab === "cart" && cart.items.length > 0 && (
        <div className="border-t border-sand bg-porcelain/60 p-4 space-y-3 shrink-0">
          {/* Budget bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium mb-1">
              <span className="text-slate-muted">
                Default budget ({formatINR(cart.defaultBudgetInr)})
              </span>
              <span
                className={`tabular-nums font-semibold ${
                  cart.requiresHighValueConfirmation
                    ? "text-turmeric"
                    : cart.exceedsDefaultBudget
                      ? "text-amber-700"
                      : "text-basil"
                }`}
              >
                {budgetPct}% used
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-sand overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  cart.requiresHighValueConfirmation || cart.exceedsDefaultBudget
                    ? "bg-turmeric"
                    : "bg-basil"
                }`}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
          </div>

          {cart.requiresHighValueConfirmation && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-turmeric shrink-0 mt-0.5" />
              <span>
                Total exceeds ₹2,000. Explicit re-confirmation will be required
                at preview.
              </span>
            </div>
          )}

          <div className="space-y-1 text-xs text-slate-muted">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium text-ink">
                {formatINR(cart.subtotalInr)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Delivery fee ({cart.distanceKm} km)</span>
              <span className="tabular-nums font-medium text-ink">
                {formatINR(cart.deliveryFeeInr)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-sand text-sm font-bold text-ink">
              <span>Total</span>
              <span className="tabular-nums">{formatINR(cart.totalInr)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={loadingPreview || !cart.restaurantIsOpen}
            onClick={onPreviewOrder}
            className="w-full rounded-full bg-saffron hover:bg-saffron-hover disabled:bg-stone-300 text-white text-sm font-semibold py-3 transition-colors min-h-[44px]"
          >
            {loadingPreview ? "Preparing Preview…" : "Preview Order"}
          </button>
        </div>
      )}
    </div>
  );
}
