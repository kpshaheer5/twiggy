export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export type City = (typeof CITIES)[number];

export const CITY_CENTERS: Record<City, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

export const DIETS = ["veg", "jain", "eggetarian", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];

export const DIET_LABELS: Record<Diet, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-Veg",
};

export const KNOWN_ALLERGENS = [
  "peanut",
  "dairy",
  "gluten",
  "tree_nut",
  "soy",
  "shellfish",
  "egg",
] as const;

export const ALLERGEN_LABELS: Record<string, string> = {
  peanut: "Peanuts",
  dairy: "Dairy",
  gluten: "Gluten",
  tree_nut: "Tree Nuts",
  soy: "Soy",
  shellfish: "Shellfish",
  egg: "Egg",
};

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const CANCELLABLE_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "PLACED",
  "ACCEPTED",
]);

/** Deterministic timestamp-based order simulator thresholds (seconds since placedAt). */
export const ORDER_SIMULATOR_STAGES: ReadonlyArray<{
  status: Exclude<OrderStatus, "CANCELLED">;
  afterSeconds: number;
  message: string;
}> = [
  { status: "PLACED", afterSeconds: 0, message: "Order received by Twiggy Genie." },
  {
    status: "ACCEPTED",
    afterSeconds: 15,
    message: "Restaurant accepted your order and queued it.",
  },
  {
    status: "PREPARING",
    afterSeconds: 45,
    message: "Kitchen is freshly preparing your dishes.",
  },
  {
    status: "OUT_FOR_DELIVERY",
    afterSeconds: 90,
    message: "Delivery partner picked up your order and is on the way.",
  },
  {
    status: "DELIVERED",
    afterSeconds: 150,
    message: "Order delivered. Enjoy your meal!",
  },
];

export const HIGH_VALUE_THRESHOLD_INR = 2000;
export const CONFIRMATION_TTL_MINUTES = 10;
export const DEFAULT_BUDGET_INR = 500;
export const DEMO_USER_EMAIL = "demo@twiggygenie.app";

export const AUTH_COOKIE_NAME = "twiggy_session";
