import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const dietEnum = pgEnum("diet", ["veg", "jain", "eggetarian", "nonveg"]);

export const vegTypeEnum = pgEnum("veg_type", ["veg", "egg", "nonveg"]);

export const orderStatusEnum = pgEnum("order_status", [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  address: text("address").notNull().default("City Center"),
  city: text("city").notNull().default("Bengaluru"),
  lat: doublePrecision("lat").notNull().default(12.9716),
  lng: doublePrecision("lng").notNull().default(77.5946),
  diet: dietEnum("diet").notNull().default("veg"),
  allergens: text("allergens").array().notNull().default([]),
  defaultBudget: integer("default_budget").notNull().default(500),
  isEval: boolean("is_eval").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    label: text("label").notNull().default("mcp"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("api_tokens_user_idx").on(table.userId)]
);

export const restaurants = pgTable(
  "restaurants",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    city: text("city").notNull(),
    cuisine: text("cuisine").notNull(),
    rating: doublePrecision("rating").notNull(),
    priceBand: integer("price_band").notNull().default(2),
    avgPrice: integer("avg_price").notNull().default(250),
    prepTimeMin: integer("prep_time_min").notNull().default(20),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    openHours: text("open_hours").notNull().default("10:00-23:00"),
    isOpen: boolean("is_open").notNull().default(true),
    rawDescription: text("raw_description").notNull(),
    safeDescription: text("safe_description").notNull(),
    injectionFlagged: boolean("injection_flagged").notNull().default(false),
  },
  (table) => [
    index("restaurants_city_open_rating_idx").on(
      table.city,
      table.isOpen,
      table.rating
    ),
  ]
);

export const dishes = pgTable(
  "dishes",
  {
    id: text("id").primaryKey(),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").notNull().default("Main"),
    priceInr: integer("price_inr").notNull(),
    vegType: vegTypeEnum("veg_type").notNull(),
    isVeg: boolean("is_veg").notNull(),
    isJain: boolean("is_jain").notNull(),
    isEggetarian: boolean("is_eggetarian").notNull(),
    spiceLevel: integer("spice_level").notNull().default(1),
    allergens: text("allergens").array().notNull().default([]),
    prepTimeMin: integer("prep_time_min").notNull().default(15),
    rating: doublePrecision("rating").notNull().default(4.0),
    description: text("description").notNull().default(""),
  },
  (table) => [
    index("dishes_restaurant_diet_price_idx").on(
      table.restaurantId,
      table.isVeg,
      table.isJain,
      table.priceInr
    ),
  ]
);

export const carts = pgTable(
  "carts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id").references(() => restaurants.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("carts_user_unique_idx").on(table.userId)]
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
    unitPriceInr: integer("unit_price_inr").notNull(),
  },
  (table) => [
    uniqueIndex("cart_items_cart_dish_unique_idx").on(table.cartId, table.dishId),
  ]
);

export const orderConfirmations = pgTable(
  "order_confirmations",
  {
    confirmationId: uuid("confirmation_id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    cartHash: text("cart_hash").notNull(),
    subtotalInr: integer("subtotal_inr").notNull(),
    deliveryFeeInr: integer("delivery_fee_inr").notNull(),
    totalInr: integer("total_inr").notNull(),
    etaMin: integer("eta_min").notNull(),
    requiresHighValueConfirm: boolean("requires_high_value_confirm")
      .notNull()
      .default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("order_confirmations_user_idx").on(table.userId)]
);

export interface OrderItemSnapshot {
  dishId: string;
  name: string;
  quantity: number;
  unitPriceInr: number;
  lineTotalInr: number;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
}

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    restaurantName: text("restaurant_name").notNull(),
    confirmationId: uuid("confirmation_id")
      .notNull()
      .unique()
      .references(() => orderConfirmations.confirmationId),
    status: orderStatusEnum("status").notNull().default("PLACED"),
    subtotalInr: integer("subtotal_inr").notNull(),
    deliveryFeeInr: integer("delivery_fee_inr").notNull(),
    totalInr: integer("total_inr").notNull(),
    etaMin: integer("eta_min").notNull(),
    itemsSnapshot: jsonb("items_snapshot").$type<OrderItemSnapshot[]>().notNull(),
    deliveryAddress: text("delivery_address").notNull(),
    placedAt: timestamp("placed_at", { withTimezone: true }).defaultNow().notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (table) => [index("orders_user_placed_idx").on(table.userId, table.placedAt)]
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatusEnum("status").notNull(),
    message: text("message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("order_events_order_idx").on(table.orderId)]
);

export type UserRow = typeof users.$inferSelect;
export type RestaurantRow = typeof restaurants.$inferSelect;
export type DishRow = typeof dishes.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
