import crypto from "crypto";
import {
  CITY_CENTERS,
  CANCELLABLE_STATUSES,
  HIGH_VALUE_THRESHOLD_INR,
  ORDER_SIMULATOR_STAGES,
  type City,
  type Diet,
  type OrderStatus,
} from "./constants";
import { AppError } from "./errors";

export interface DishSafetyFields {
  id: string;
  name: string;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  allergens: string[];
}

export interface UserSafetyProfile {
  id: string;
  diet: Diet;
  allergens: string[];
}

export interface RestaurantStatusFields {
  id: string;
  name: string;
  isOpen: boolean;
  openHours: string;
}

export function normalizeAllergen(value: string): string {
  const clean = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  // Normalize common plurals/synonyms so "peanuts" matches "peanut" and "eggs" matches "egg".
  if (clean === "peanuts" || clean === "groundnut" || clean === "groundnuts") {
    return "peanut";
  }
  if (clean === "eggs") return "egg";
  if (clean === "nuts" || clean === "tree_nuts" || clean === "treenut" || clean === "treenuts") {
    return "tree_nut";
  }
  if (clean === "milk" || clean === "lactose" || clean === "cheese" || clean === "paneer") {
    return "dairy";
  }
  if (clean === "soya" || clean === "soybean" || clean === "soybeans") {
    return "soy";
  }
  if (clean === "wheat") return "gluten";
  if (clean === "prawns" || clean === "prawn" || clean === "shrimp") {
    return "shellfish";
  }
  return clean;
}

export function normalizeAllergenList(list: ReadonlyArray<string>): string[] {
  return Array.from(new Set(list.map(normalizeAllergen).filter(Boolean))).sort();
}

export function findAllergenConflicts(
  userAllergens: ReadonlyArray<string>,
  dishAllergens: ReadonlyArray<string>
): string[] {
  const userSet = new Set(userAllergens.map(normalizeAllergen));
  const conflicts = new Set<string>();
  for (const item of dishAllergens) {
    const norm = normalizeAllergen(item);
    if (userSet.has(norm)) {
      conflicts.add(norm);
    }
  }
  return Array.from(conflicts).sort();
}

/**
 * Exact diet compatibility rules:
 * - jain: must be is_jain && is_veg (vegType === "veg" && jainFriendly === true)
 * - veg: must be is_veg && !is_eggetarian (vegType === "veg")
 * - eggetarian: veg or egg only (vegType === "veg" || vegType === "egg")
 * - nonveg: all dishes allowed
 */
export function isDishAllowedForDiet(
  diet: Diet,
  dish: Pick<DishSafetyFields, "vegType" | "jainFriendly">
): boolean {
  switch (diet) {
    case "jain":
      return dish.vegType === "veg" && dish.jainFriendly === true;
    case "veg":
      return dish.vegType === "veg";
    case "eggetarian":
      return dish.vegType === "veg" || dish.vegType === "egg";
    case "nonveg":
      return true;
  }
}

export function getDietViolationReason(
  diet: Diet,
  dish: Pick<DishSafetyFields, "name" | "vegType" | "jainFriendly">
): string | null {
  if (isDishAllowedForDiet(diet, dish)) return null;
  if (diet === "jain") {
    return `${dish.name} is not Jain-friendly, so it was blocked for your Jain diet profile.`;
  }
  if (diet === "veg") {
    const kind = dish.vegType === "egg" ? "contains egg" : "is non-vegetarian";
    return `${dish.name} ${kind}, so it was blocked for your Vegetarian diet profile.`;
  }
  if (diet === "eggetarian") {
    return `${dish.name} is non-vegetarian, so it was blocked for your Eggetarian diet profile.`;
  }
  return `${dish.name} violates your ${diet} diet profile.`;
}

export function assertDishSafeForUser(
  user: UserSafetyProfile,
  dish: DishSafetyFields
): void {
  const allergenConflicts = findAllergenConflicts(user.allergens, dish.allergens);
  if (allergenConflicts.length > 0) {
    throw new AppError(
      "ALLERGEN_VIOLATION",
      `Blocked ${dish.name}: it contains ${allergenConflicts.join(", ")}, which is listed in your allergen profile.`,
      422,
      {
        dishId: dish.id,
        dishName: dish.name,
        conflictingAllergens: allergenConflicts,
      }
    );
  }

  const dietReason = getDietViolationReason(user.diet, dish);
  if (dietReason) {
    throw new AppError("DIET_VIOLATION", dietReason, 422, {
      dishId: dish.id,
      dishName: dish.name,
      userDiet: user.diet,
      dishVegType: dish.vegType,
      dishJainFriendly: dish.jainFriendly,
    });
  }
}

export function assertRestaurantOpen(restaurant: RestaurantStatusFields): void {
  if (!restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      `${restaurant.name} is currently closed (hours: ${restaurant.openHours}), so it cannot accept orders right now.`,
      422,
      {
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        openHours: restaurant.openHours,
      }
    );
  }
}

export function computeCartHash(
  userId: string,
  restaurantId: string,
  items: ReadonlyArray<{ dishId: string; quantity: number; unitPriceInr: number }>
): string {
  const normalized = [...items]
    .map((i) => ({
      dishId: i.dishId,
      quantity: i.quantity,
      unitPriceInr: i.unitPriceInr,
    }))
    .sort((a, b) => a.dishId.localeCompare(b.dishId));

  return crypto
    .createHash("sha256")
    .update(JSON.stringify({ userId, restaurantId, items: normalized }))
    .digest("hex");
}

export function isHighValueOrder(totalInr: number): boolean {
  return totalInr > HIGH_VALUE_THRESHOLD_INR;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function getCityCenter(city: string): { lat: number; lng: number } {
  const matched = (CITY_CENTERS as Record<string, { lat: number; lng: number }>)[city];
  return matched ?? CITY_CENTERS["Bengaluru" as City];
}

export function calculateTravelMinutes(distanceKm: number): number {
  return Math.max(5, Math.min(45, Math.round(distanceKm * 3.5)));
}

export function calculateDeliveryEtaMinutes(
  prepTimeMinutes: number,
  distanceKm: number
): number {
  return prepTimeMinutes + calculateTravelMinutes(distanceKm);
}

export function calculateDeliveryFee(distanceKm: number, subtotalInr: number): number {
  if (subtotalInr <= 0) return 0;
  const base = 25;
  const perKm = Math.round(Math.max(0, distanceKm - 2) * 5);
  return Math.min(79, base + perKm);
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export interface OrderTimelineStep {
  status: Exclude<OrderStatus, "CANCELLED">;
  message: string;
  at: string;
  reached: boolean;
}

export interface ComputedOrderProgress {
  status: OrderStatus;
  elapsedSeconds: number;
  cancellable: boolean;
  timeline: OrderTimelineStep[];
}

export function computeOrderProgress(
  placedAt: Date,
  cancelledAt: Date | null,
  now: Date = new Date()
): ComputedOrderProgress {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((now.getTime() - placedAt.getTime()) / 1000)
  );

  if (cancelledAt) {
    return {
      status: "CANCELLED",
      elapsedSeconds,
      cancellable: false,
      timeline: ORDER_SIMULATOR_STAGES.map((stage) => ({
        status: stage.status,
        message: stage.message,
        at: new Date(placedAt.getTime() + stage.afterSeconds * 1000).toISOString(),
        reached:
          placedAt.getTime() + stage.afterSeconds * 1000 <= cancelledAt.getTime(),
      })),
    };
  }

  let currentStatus: Exclude<OrderStatus, "CANCELLED"> = "PLACED";
  const timeline: OrderTimelineStep[] = ORDER_SIMULATOR_STAGES.map((stage) => {
    const reached = elapsedSeconds >= stage.afterSeconds;
    if (reached) {
      currentStatus = stage.status;
    }
    return {
      status: stage.status,
      message: stage.message,
      at: new Date(placedAt.getTime() + stage.afterSeconds * 1000).toISOString(),
      reached,
    };
  });

  return {
    status: currentStatus,
    elapsedSeconds,
    cancellable: CANCELLABLE_STATUSES.has(currentStatus),
    timeline,
  };
}
