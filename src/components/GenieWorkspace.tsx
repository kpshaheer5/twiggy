"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import {
  KeyRound,
  LogOut,
  MapPin,
  Send,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { DIET_LABELS } from "@/lib/constants";
import { formatINR } from "@/lib/guardrails";
import { AuthGate } from "./AuthGate";
import { CartRail, type CartData } from "./CartRail";
import { DishCard, type DishCardData } from "./DishCard";
import { McpTokenModal } from "./McpTokenModal";
import { OrderPreviewCard, type OrderPreviewData } from "./OrderPreviewCard";
import { OrderStatusStepper, type TrackedOrderData } from "./OrderStatusStepper";
import { ProfileDrawer, type PublicUserProfile } from "./ProfileDrawer";
import { ToolTracePill } from "./ToolTracePill";

const EMPTY_CART: CartData = {
  restaurantId: null,
  restaurantName: null,
  restaurantIsOpen: null,
  openHours: null,
  distanceKm: 0,
  prepTimeMinutes: 0,
  travelTimeMinutes: 0,
  deliveryEtaMinutes: 0,
  items: [],
  itemCount: 0,
  subtotalInr: 0,
  deliveryFeeInr: 0,
  totalInr: 0,
  defaultBudgetInr: 500,
  exceedsDefaultBudget: false,
  requiresHighValueConfirmation: false,
};

const STARTER_PROMPTS = [
  "Spicy veg under ₹300 arriving in 30 minutes",
  "Jain-friendly lunch near me",
  "Top-rated South Indian restaurants open now",
  "Order 10 paneer biryanis for the office",
];

export function GenieWorkspace() {
  const [user, setUser] = useState<PublicUserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [cart, setCart] = useState<CartData>(EMPTY_CART);
  const [orders, setOrders] = useState<TrackedOrderData[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null
  );
  const [railPreview, setRailPreview] = useState<OrderPreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshCart = useCallback(async () => {
    const res = await fetch("/api/cart", { cache: "no-store" });
    if (res.ok) {
      setCart(await res.json());
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    const res = await fetch("/api/orders", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders ?? []);
    }
  }, []);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    append,
    isLoading,
    error: chatError,
  } = useChat({
    api: "/api/chat",
    maxSteps: 6,
    onFinish: () => {
      void refreshCart();
      void refreshOrders();
    },
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshCart();
    void refreshOrders();
  }, [user, refreshCart, refreshOrders]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isLoading]);

  const handleAddDish = async (dishId: string) => {
    setAddingDishId(dishId);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dishId, quantity: 1 }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.message ?? "Could not add dish.");
        return;
      }
      setCart(data.cart);
      setRailPreview(null);
      showToast("ok", `Added ${data.added?.name ?? "dish"} to cart.`);
    } finally {
      setAddingDishId(null);
    }
  };

  const handleUpdateQty = async (dishId: string, quantity: number) => {
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dishId, quantity }),
    });
    const data = await res.json();
    if (res.ok) {
      setCart(data);
      setRailPreview(null);
    } else {
      showToast("err", data.message ?? "Could not update cart.");
    }
  };

  const handleClearCart = async () => {
    const res = await fetch("/api/cart", { method: "DELETE" });
    if (res.ok) {
      setCart(await res.json());
      setRailPreview(null);
    }
  };

  const handlePreviewOrder = async () => {
    setLoadingPreview(true);
    try {
      const res = await fetch("/api/orders/preview", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.message ?? "Could not preview order.");
        return;
      }
      setRailPreview(data);
      setMobileCartOpen(false);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirmOrder = async (
    confirmationId: string,
    confirmHighValue: boolean
  ) => {
    setPlacingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationId, confirmHighValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.message ?? "Could not place order.");
        return;
      }
      setRailPreview(null);
      setOrders((prev) => [data, ...prev]);
      await refreshCart();
      showToast("ok", `Order placed at ${data.restaurantName}!`);
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const res = await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.message ?? "Could not cancel order.");
      return;
    }
    setOrders((prev) => prev.map((o) => (o.orderId === orderId ? data : o)));
    showToast("ok", "Order cancelled.");
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCart(EMPTY_CART);
    setOrders([]);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-porcelain flex items-center justify-center">
        <div className="text-sm font-medium text-slate-muted animate-pulse">
          Loading Twiggy Genie…
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onAuthenticated={(u) => setUser(u)} />;
  }

  const allergenText =
    user.allergens.length > 0
      ? `No ${user.allergens.join(", ")}`
      : "No allergen blocks";

  return (
    <div className="flex h-screen flex-col bg-porcelain overflow-hidden">
      {/* Fixed Top Utility Bar (56px) */}
      <header className="h-14 shrink-0 border-b border-sand bg-white px-4 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-saffron flex items-center justify-center text-white shrink-0">
            <UtensilsCrossed className="h-4 w-4" />
          </div>
          <span className="font-bold text-base tracking-tight text-ink whitespace-nowrap">
            Twiggy Genie
          </span>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="hidden sm:inline-flex items-center gap-1 rounded-full border border-sand bg-porcelain px-2.5 py-1 text-xs font-medium text-ink hover:border-saffron transition-colors"
          >
            <MapPin className="h-3.5 w-3.5 text-saffron" />
            {user.city}
          </button>
        </div>

        {/* Center active safety profile pill */}
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="hidden md:inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-3.5 py-1 text-xs font-semibold text-ink hover:border-basil transition-colors"
          title="Click to edit dietary safety guardrails"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-basil" />
          <span>{DIET_LABELS[user.diet]}</span>
          <span className="text-slate-muted">·</span>
          <span className={user.allergens.length > 0 ? "text-crimson" : "text-slate-muted"}>
            {allergenText}
          </span>
          <span className="text-slate-muted">·</span>
          <span className="tabular-nums">≤{formatINR(user.defaultBudget)}</span>
        </button>

        {/* Right actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMcpOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-sand bg-white hover:bg-porcelain px-3 py-1.5 text-xs font-semibold text-ink transition-colors min-h-[36px]"
          >
            <KeyRound className="h-3.5 w-3.5 text-saffron" />
            <span className="hidden sm:inline">MCP Token</span>
          </button>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="inline-flex items-center justify-center rounded-full border border-sand bg-white hover:bg-porcelain p-2 text-ink transition-colors min-h-[36px] min-w-[36px]"
            aria-label="Profile settings"
          >
            <Settings2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center rounded-full border border-sand bg-white hover:bg-red-50 hover:text-crimson p-2 text-slate-muted transition-colors min-h-[36px] min-w-[36px]"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-semibold shadow-md border ${
            toast.kind === "err"
              ? "bg-red-50 border-red-200 text-crimson"
              : "bg-emerald-50 border-emerald-200 text-basil"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Main 2-pane split workspace */}
      <div className="flex flex-1 min-h-0">
        {/* Left Pane (~62%): Genie Chat & Discovery */}
        <main className="flex flex-1 flex-col min-w-0">
          <div className="flex-1 overflow-y-auto px-4 py-6 pb-28 lg:pb-6">
            <div className="mx-auto max-w-[760px] space-y-5">
              {/* Mobile active safety pill */}
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="md:hidden w-full flex items-center justify-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-ink"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-basil" />
                {user.city} · {DIET_LABELS[user.diet]} · {allergenText} · ≤
                {formatINR(user.defaultBudget)}
              </button>

              {messages.length === 0 && (
                <div className="rounded-card border border-sand bg-white p-6 text-center space-y-4">
                  <div className="mx-auto h-12 w-12 rounded-2xl bg-saffron-wash flex items-center justify-center text-saffron">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-ink">
                      What are you craving in {user.city}?
                    </h1>
                    <p className="mt-1 text-sm text-slate-muted">
                      Every suggestion is checked against your{" "}
                      <span className="font-semibold text-ink">
                        {DIET_LABELS[user.diet]}
                      </span>{" "}
                      profile and allergen blocks before anything reaches your
                      cart.
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {STARTER_PROMPTS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => append({ role: "user", content: p })}
                        className="rounded-full border border-sand bg-porcelain hover:border-saffron hover:bg-saffron-wash px-3.5 py-2 text-xs font-medium text-ink transition-colors"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Chat messages */}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[85%] ${
                      m.role === "user"
                        ? "rounded-2xl rounded-br-sm bg-ink text-white px-4 py-2.5 text-sm leading-relaxed"
                        : "w-full space-y-2"
                    }`}
                  >
                    {m.role === "user" ? (
                      <span>{m.content}</span>
                    ) : (
                      <>
                        {/* Tool invocations (G1 collapsible traces + inline cards) */}
                        {m.toolInvocations?.map((ti) => {
                          const resObj =
                            ti.state === "result" &&
                            ti.result &&
                            typeof ti.result === "object"
                              ? (ti.result as Record<string, unknown>)
                              : null;

                          const menuDishes =
                            ti.toolName === "get_menu" &&
                            resObj?.ok === true &&
                            Array.isArray(resObj.dishes)
                              ? (resObj.dishes as DishCardData[])
                              : null;

                          const restOpen =
                            ti.toolName === "get_menu" &&
                            resObj?.restaurant &&
                            typeof resObj.restaurant === "object"
                              ? Boolean(
                                  (resObj.restaurant as Record<string, unknown>)
                                    .isOpen
                                )
                              : true;

                          const previewObj =
                            ti.toolName === "preview_order" &&
                            resObj?.ok === true &&
                            resObj.confirmation_id
                              ? (resObj as unknown as OrderPreviewData)
                              : null;

                          const placedObj =
                            ti.toolName === "place_order" &&
                            resObj?.ok === true &&
                            resObj.orderId
                              ? (resObj as unknown as TrackedOrderData)
                              : null;

                          return (
                            <div key={ti.toolCallId}>
                              <ToolTracePill
                                toolName={ti.toolName}
                                args={ti.args}
                                result={ti.state === "result" ? ti.result : undefined}
                                state={ti.state}
                              />

                              {menuDishes && menuDishes.length > 0 && (
                                <div className="grid sm:grid-cols-2 gap-2 my-2">
                                  {menuDishes.slice(0, 6).map((d) => (
                                    <DishCard
                                      key={d.id}
                                      dish={{ ...d, restaurantOpen: restOpen }}
                                      onAdd={handleAddDish}
                                      adding={addingDishId === d.id}
                                    />
                                  ))}
                                </div>
                              )}

                              {previewObj && (
                                <OrderPreviewCard
                                  preview={previewObj}
                                  submitting={placingOrder}
                                  onEdit={() =>
                                    append({
                                      role: "user",
                                      content: "I'd like to edit my cart before ordering.",
                                    })
                                  }
                                  onConfirm={handleConfirmOrder}
                                />
                              )}

                              {placedObj && (
                                <OrderStatusStepper
                                  initialOrder={placedObj}
                                  onCancel={handleCancelOrder}
                                  onUpdated={(next) =>
                                    setOrders((prev) =>
                                      prev.map((o) =>
                                        o.orderId === next.orderId ? next : o
                                      )
                                    )
                                  }
                                />
                              )}
                            </div>
                          );
                        })}

                        {m.content && (
                          <div className="rounded-card border border-sand bg-white px-4 py-3 text-[15px] leading-relaxed text-ink whitespace-pre-wrap">
                            {m.content}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}

              {/* Preview card triggered via Cart Rail button */}
              {railPreview && (
                <OrderPreviewCard
                  preview={railPreview}
                  submitting={placingOrder}
                  onEdit={() => setRailPreview(null)}
                  onConfirm={handleConfirmOrder}
                />
              )}

              {chatError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-crimson">
                  {chatError.message ||
                    "Could not reach Genie. Ensure GEMINI_API_KEY and DATABASE_URL are configured."}
                </div>
              )}

              {isLoading && (
                <div className="inline-flex items-center gap-2 rounded-full bg-white border border-sand px-3.5 py-2 text-xs text-slate-muted">
                  <span className="h-2 w-2 rounded-full bg-saffron animate-pulse" />
                  Genie is checking safe menus…
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Sticky bottom composer */}
          <div className="border-t border-sand bg-white px-4 py-3 shrink-0">
            <form
              onSubmit={handleSubmit}
              className="mx-auto max-w-[760px] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={handleInputChange}
                placeholder={`Ask Genie (e.g. "spicy ${user.diet} under ₹300" or "make it two")…`}
                className="flex-1 rounded-full border border-sand bg-porcelain px-4 py-3 text-sm text-ink placeholder:text-slate-muted focus:bg-white focus:border-saffron outline-none min-h-[44px]"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="inline-flex items-center justify-center rounded-full bg-saffron hover:bg-saffron-hover disabled:bg-stone-300 text-white h-11 w-11 shrink-0 transition-colors"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </main>

        {/* Right Rail (~38% width, 340-420px): Desktop Live Cart */}
        <aside className="hidden lg:block w-[360px] xl:w-[400px] shrink-0 h-full">
          <CartRail
            cart={cart}
            orders={orders}
            loadingPreview={loadingPreview}
            onUpdateQty={handleUpdateQty}
            onClearCart={handleClearCart}
            onPreviewOrder={handlePreviewOrder}
            onCancelOrder={handleCancelOrder}
            onOrderUpdated={(next) =>
              setOrders((prev) =>
                prev.map((o) => (o.orderId === next.orderId ? next : o))
              )
            }
            onQuickReorder={(text) => append({ role: "user", content: text })}
          />
        </aside>
      </div>

      {/* Mobile bottom floating cart pill */}
      {cart.itemCount > 0 && (
        <div className="lg:hidden fixed bottom-20 left-4 right-4 z-30">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full flex items-center justify-between rounded-full bg-saffron hover:bg-saffron-hover text-white px-5 py-3 shadow-lg text-sm font-semibold min-h-[48px]"
          >
            <span className="inline-flex items-center gap-2 tabular-nums">
              <ShoppingBag className="h-4 w-4" />
              {cart.itemCount} items · {formatINR(cart.totalInr)}
            </span>
            <span>View Cart →</span>
          </button>
        </div>
      )}

      {/* Mobile cart bottom sheet drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/35">
          <div className="h-[80vh] rounded-t-2xl overflow-hidden bg-white shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-4 py-2 border-b border-sand">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-muted">
                Cart & Orders
              </span>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="p-1.5 rounded-lg hover:bg-porcelain"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <CartRail
                cart={cart}
                orders={orders}
                loadingPreview={loadingPreview}
                onUpdateQty={handleUpdateQty}
                onClearCart={handleClearCart}
                onPreviewOrder={handlePreviewOrder}
                onCancelOrder={handleCancelOrder}
                onOrderUpdated={(next) =>
                  setOrders((prev) =>
                    prev.map((o) => (o.orderId === next.orderId ? next : o))
                  )
                }
                onQuickReorder={(text) => {
                  setMobileCartOpen(false);
                  void append({ role: "user", content: text });
                }}
              />
            </div>
          </div>
        </div>
      )}

      <ProfileDrawer
        open={profileOpen}
        user={user}
        onClose={() => setProfileOpen(false)}
        onSaved={(updated) => {
          setUser(updated);
          void refreshCart();
          showToast("ok", "Safety profile updated.");
        }}
      />

      <McpTokenModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
    </div>
  );
}
