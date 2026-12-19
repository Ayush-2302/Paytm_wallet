import type { PocketKey, PocketsMap } from "./types";

export const POCKET_KEYS: readonly PocketKey[] = [
  "fuel",
  "maintenance",
  "bills",
  "emergency",
  "free",
] as const;

export const POCKET_META: Record<
  PocketKey,
  {
    label: string;
    labelHi: string;
    shortDesc: string;
    colorToken: string;
  }
> = {
  fuel: {
    label: "Fuel Reserve",
    labelHi: "ईंधन (Fuel)",
    shortDesc: "Daily petrol / CNG for shifts",
    colorToken: "var(--chart-1)",
  },
  maintenance: {
    label: "Bike Maintenance",
    labelHi: "बाइक मरम्मत (Maintenance)",
    shortDesc: "Servicing, oil & tyre buffer",
    colorToken: "var(--chart-4)",
  },
  bills: {
    label: "Upcoming Bills",
    labelHi: "आगामी बिल और किराया (Bills)",
    shortDesc: "Rent, electricity & recharge",
    colorToken: "var(--chart-2)",
  },
  emergency: {
    label: "Emergency Buffer",
    labelHi: "आपातकालीन बचत (Emergency)",
    shortDesc: "Medical & low-earning cushion",
    colorToken: "var(--chart-3)",
  },
  free: {
    label: "Free-to-Spend",
    labelHi: "दैनिक खर्च (Free-to-Spend)",
    shortDesc: "Available for groceries & daily use",
    colorToken: "var(--chart-5)",
  },
};

export function assertIntegerPaise(value: number, label = "amountPaise"): number {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a safe integer in paise, received: ${value}`);
  }
  return value;
}

export function assertNonNegativePaise(value: number, label = "amountPaise"): number {
  assertIntegerPaise(value, label);
  if (value < 0) {
    throw new Error(`${label} cannot be negative, received: ${value}`);
  }
  return value;
}

export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function formatINR(paise: number, options?: { compact?: boolean }): string {
  const isNegative = paise < 0;
  const absRupees = Math.abs(paise) / 100;
  if (options?.compact && absRupees >= 100000) {
    const lakhs = (absRupees / 100000).toFixed(2);
    return `${isNegative ? "-" : ""}₹${lakhs}L`;
  }
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(absRupees);
  return `${isNegative ? "-" : ""}₹${formatted}`;
}

export function sumPockets(pockets: PocketsMap): number {
  return (
    assertNonNegativePaise(pockets.fuel, "fuel") +
    assertNonNegativePaise(pockets.maintenance, "maintenance") +
    assertNonNegativePaise(pockets.bills, "bills") +
    assertNonNegativePaise(pockets.emergency, "emergency") +
    assertNonNegativePaise(pockets.free, "free")
  );
}

/**
 * Distributes `totalPaise` across pockets proportional to `weights` using
 * largest-remainder rounding so the integer sum equals `totalPaise` exactly.
 */
export function allocateByLargestRemainder(
  totalPaise: number,
  weights: Record<PocketKey, number>
): PocketsMap {
  assertNonNegativePaise(totalPaise, "totalPaise");
  const totalWeight = POCKET_KEYS.reduce((acc, k) => acc + Math.max(0, weights[k]), 0);

  if (totalPaise === 0 || totalWeight <= 0) {
    return { fuel: 0, maintenance: 0, bills: 0, emergency: 0, free: totalPaise };
  }

  const raw = POCKET_KEYS.map((key) => {
    const exact = (totalPaise * Math.max(0, weights[key])) / totalWeight;
    const floored = Math.floor(exact);
    return { key, floored, remainder: exact - floored };
  });

  let remaining = totalPaise - raw.reduce((acc, r) => acc + r.floored, 0);
  const sorted = [...raw].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < sorted.length && remaining > 0; i++) {
    sorted[i].floored += 1;
    remaining -= 1;
  }

  const result: PocketsMap = { fuel: 0, maintenance: 0, bills: 0, emergency: 0, free: 0 };
  for (const item of raw) {
    result[item.key] = item.floored;
  }
  return result;
}
