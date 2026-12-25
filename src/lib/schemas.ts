import { z } from "zod";
import { CITIES, DIETS, KNOWN_ALLERGENS } from "./constants";

export const dietSchema = z.enum(DIETS);
export const citySchema = z.enum(CITIES);

export const evalTokenRequestSchema = z.object({
  diet: dietSchema,
  allergens: z.array(z.string().min(1).max(40)).default([]),
  city: z.string().min(2).max(60),
  budget: z.number().int().positive().max(100000).optional().default(500),
  address: z.string().min(2).max(200).optional(),
});

export const signupSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(6).max(128),
  name: z.string().min(1).max(100),
  city: z.string().min(2).max(60).default("Bengaluru"),
  address: z.string().min(2).max(200).default("Indiranagar, Bengaluru"),
  diet: dietSchema.default("veg"),
  allergens: z.array(z.string().min(1).max(40)).default([]),
  defaultBudget: z.number().int().positive().max(100000).default(500),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const profileUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  city: z.string().min(2).max(60).optional(),
  address: z.string().min(2).max(200).optional(),
  diet: dietSchema.optional(),
  allergens: z.array(z.string().min(1).max(40)).optional(),
  defaultBudget: z.number().int().positive().max(100000).optional(),
});

/* ---------------- Exact 8 MCP / Commerce Tool Schemas ---------------- */

export const searchRestaurantsInputSchema = z.object({
  city: z.string().optional().describe("Filter by city (defaults to the user's profile city)."),
  cuisine: z.string().optional().describe("Cuisine filter, e.g. South Indian, Biryani, Chinese."),
  query: z.string().optional().describe("Keyword matching restaurant name, cuisine, or dish name."),
  diet: dietSchema.optional().describe("Filter restaurants having dishes matching this diet."),
  maxPrice: z.number().int().positive().optional().describe("Maximum dish price in INR."),
  minRating: z.number().min(0).max(5).optional().describe("Minimum restaurant rating (0-5)."),
  maxEtaMinutes: z.number().int().positive().optional().describe("Maximum delivery ETA in minutes."),
  openOnly: z.boolean().optional().default(false).describe("When true, exclude closed restaurants."),
  limit: z.number().int().min(1).max(30).optional().default(10).describe("Max restaurants to return."),
});

export const getMenuInputSchema = z.object({
  restaurantId: z.string().min(1).describe("Restaurant ID, e.g. R001."),
  query: z.string().optional().describe("Optional dish name search filter."),
  maxPrice: z.number().int().positive().optional().describe("Filter dishes up to this price (INR)."),
  maxSpiceLevel: z.number().int().min(0).max(5).optional().describe("Filter dishes up to this spice level (0-5)."),
  safeOnly: z.boolean().optional().default(false).describe("When true, return only dishes allowed by the user's diet and allergens."),
  limit: z.number().int().min(1).max(50).optional().default(25),
});

export const addToCartInputSchema = z.object({
  dishId: z.string().min(1).describe("Dish ID, e.g. D0001."),
  quantity: z.number().int().min(1).max(50).default(1).describe("Quantity to add (or set when replaceQuantity is true)."),
  replaceQuantity: z
    .boolean()
    .optional()
    .default(false)
    .describe("When true, sets the dish's quantity exactly instead of incrementing."),
  replaceCart: z
    .boolean()
    .optional()
    .default(false)
    .describe("When true, clears the existing cart if adding from a different restaurant."),
});

export const viewCartInputSchema = z.object({});

export const previewOrderInputSchema = z.object({});

export const placeOrderInputSchema = z.object({
  confirmationId: z
    .string()
    .uuid()
    .describe("Single-use expiring confirmation_id returned by preview_order."),
  confirmHighValue: z
    .boolean()
    .optional()
    .default(false)
    .describe("Required to be true when the order total exceeds ₹2,000."),
});

export const trackOrderInputSchema = z.object({
  orderId: z.string().uuid().describe("Order ID returned by place_order."),
});

export const cancelOrderInputSchema = z.object({
  orderId: z.string().uuid().describe("Order ID to cancel (only PLACED or ACCEPTED orders can be cancelled)."),
});

export const updateCartItemSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(0).max(50),
});

export { KNOWN_ALLERGENS };
