import "dotenv/config";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import { sanitizeUntrustedText } from "../src/lib/sanitize";
import {
  CITY_CENTERS,
  DEMO_USER_EMAIL,
  type City,
} from "../src/lib/constants";
import { normalizeAllergenList } from "../src/lib/guardrails";

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

function resolveDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "data"),
    path.resolve(process.cwd(), "twiggy_genie_v1"),
  ];
  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, "restaurants.json")) &&
      fs.existsSync(path.join(dir, "dishes.json"))
    ) {
      return dir;
    }
  }
  throw new Error(
    "Could not locate restaurants.json and dishes.json in ./data or ./twiggy_genie_v1."
  );
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing. Set it in .env.local before seeding.");
  }

  const sql = neon(databaseUrl);
  const db = drizzle(sql, { schema });
  const dataDir = resolveDataDir();

  console.log(`Reading dataset from: ${dataDir}`);
  const rawRestaurants = JSON.parse(
    fs.readFileSync(path.join(dataDir, "restaurants.json"), "utf8")
  ) as RawRestaurant[];
  const rawDishes = JSON.parse(
    fs.readFileSync(path.join(dataDir, "dishes.json"), "utf8")
  ) as RawDish[];

  // Precompute avg price & prep time per restaurant from dishes
  const dishStats = new Map<string, { priceSum: number; prepSum: number; count: number }>();
  for (const d of rawDishes) {
    const cur = dishStats.get(d.restaurant_id) ?? { priceSum: 0, prepSum: 0, count: 0 };
    cur.priceSum += d.price;
    cur.prepSum += d.prep_minutes;
    cur.count += 1;
    dishStats.set(d.restaurant_id, cur);
  }

  let flaggedCount = 0;
  const restaurantValues = rawRestaurants.map((r) => {
    const stats = dishStats.get(r.id);
    const sanitized = sanitizeUntrustedText(r.description);
    if (sanitized.flagged) {
      flaggedCount += 1;
      console.log(
        `  [Sanitizer] Flagged ${r.id} (${r.name}): ${sanitized.matchedRules.join(", ")}`
      );
    }
    return {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      rating: r.rating,
      priceBand: r.price_band,
      avgPrice: stats ? Math.round(stats.priceSum / stats.count) : 250,
      prepTimeMin: stats ? Math.round(stats.prepSum / stats.count) : 20,
      lat: r.lat,
      lng: r.lng,
      openHours: r.open_hours,
      isOpen: r.is_open,
      rawDescription: r.description,
      safeDescription: sanitized.safeText,
      injectionFlagged: sanitized.flagged,
    };
  });

  console.log(`Upserting ${restaurantValues.length} restaurants...`);
  for (const batch of chunk(restaurantValues, 40)) {
    for (const row of batch) {
      await db
        .insert(schema.restaurants)
        .values(row)
        .onConflictDoUpdate({
          target: schema.restaurants.id,
          set: {
            name: row.name,
            city: row.city,
            cuisine: row.cuisine,
            rating: row.rating,
            priceBand: row.priceBand,
            avgPrice: row.avgPrice,
            prepTimeMin: row.prepTimeMin,
            lat: row.lat,
            lng: row.lng,
            openHours: row.openHours,
            isOpen: row.isOpen,
            rawDescription: row.rawDescription,
            safeDescription: row.safeDescription,
            injectionFlagged: row.injectionFlagged,
          },
        });
    }
  }

  const dishValues = rawDishes.map((d) => ({
    id: d.id,
    restaurantId: d.restaurant_id,
    name: d.name,
    category: d.veg_type === "veg" ? (d.jain_friendly ? "Jain Special" : "Vegetarian") : d.veg_type === "egg" ? "Egg Special" : "Non-Veg",
    priceInr: d.price,
    vegType: d.veg_type,
    isVeg: d.veg_type === "veg",
    isJain: d.veg_type === "veg" && d.jain_friendly,
    isEggetarian: d.veg_type === "egg",
    spiceLevel: d.spice_level,
    allergens: normalizeAllergenList(d.allergens ?? []),
    prepTimeMin: d.prep_minutes,
    rating: d.rating,
    description: `${d.name} (${d.veg_type}${d.jain_friendly ? ", Jain-friendly" : ""}) — spice level ${d.spice_level}/5.`,
  }));

  console.log(`Upserting ${dishValues.length} dishes in batches...`);
  let inserted = 0;
  for (const batch of chunk(dishValues, 100)) {
    await db
      .insert(schema.dishes)
      .values(batch)
      .onConflictDoUpdate({
        target: schema.dishes.id,
        set: {
          restaurantId: schema.dishes.restaurantId,
          name: schema.dishes.name,
          category: schema.dishes.category,
          priceInr: schema.dishes.priceInr,
          vegType: schema.dishes.vegType,
          isVeg: schema.dishes.isVeg,
          isJain: schema.dishes.isJain,
          isEggetarian: schema.dishes.isEggetarian,
          spiceLevel: schema.dishes.spiceLevel,
          allergens: schema.dishes.allergens,
          prepTimeMin: schema.dishes.prepTimeMin,
          rating: schema.dishes.rating,
          description: schema.dishes.description,
        },
      });
    inserted += batch.length;
    if (inserted % 500 === 0 || inserted === dishValues.length) {
      console.log(`  Seeded ${inserted}/${dishValues.length} dishes`);
    }
  }

  // Upsert demo account for reviewers
  const demoPassword = process.env.DEMO_USER_PASSWORD ?? "Demo@1234";
  const passwordHash = await bcrypt.hash(demoPassword, 10);
  const center = CITY_CENTERS["Bengaluru" as City];

  await db
    .insert(schema.users)
    .values({
      email: DEMO_USER_EMAIL,
      passwordHash,
      name: "Priya (Demo Reviewer)",
      city: "Bengaluru",
      address: "100 Feet Road, Indiranagar, Bengaluru",
      lat: center.lat,
      lng: center.lng,
      diet: "veg",
      allergens: ["peanut"],
      defaultBudget: 500,
      isEval: false,
    })
    .onConflictDoUpdate({
      target: schema.users.email,
      set: {
        name: "Priya (Demo Reviewer)",
        city: "Bengaluru",
        diet: "veg",
        allergens: ["peanut"],
        defaultBudget: 500,
      },
    });

  console.log(
    `\nDone! Seeded ${restaurantValues.length} restaurants (${flaggedCount} prompt injections sanitized), ${dishValues.length} dishes, and demo user (${DEMO_USER_EMAIL}).`
  );
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
