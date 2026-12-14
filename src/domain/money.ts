const currency = new Intl.NumberFormat("id-ID", {
  style: "currency", currency: "IDR", maximumFractionDigits: 0,
});

/** Formats whole rupiah, e.g. 48000 → "Rp 48.000". */
export function rupiah(amount: number) {
  return currency.format(amount);
}

/** Converts a percentage with up to two decimals (e.g. "10.5") to basis points (1050). */
export function percentToBasisPoints(percent: number | string) {
  const value = typeof percent === "string" ? Number(percent) : percent;
  if (!Number.isFinite(value)) throw new RangeError("Persentase tidak valid.");
  return Math.round(value * 100);
}

/** Converts basis points (1050) back to a two-decimal percentage string ("10.50"). */
export function basisPointsToPercent(basisPoints: number) {
  if (!Number.isInteger(basisPoints)) throw new RangeError("Basis poin harus bilangan bulat.");
  return (basisPoints / 100).toFixed(2);
}

/** Applies a basis-point rate to a whole-rupiah amount, rounding half up. */
export function applyRate(amount: number, basisPoints: number) {
  return Math.round(amount * basisPoints / 10_000);
}

/**
 * Splits `amount` proportionally to `weights` using the largest remainder method,
 * so the parts are whole rupiah and always add up to `amount`.
 */
export function allocate(amount: number, weights: number[]) {
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  if (!weightTotal) return weights.map(() => 0);

  const denominator = BigInt(weightTotal);
  const shares = weights.map((weight, index) => {
    const numerator = BigInt(amount) * BigInt(weight);
    return { index, value: Number(numerator / denominator), remainder: Number(numerator % denominator) };
  });
  const totalRounded = shares.reduce((sum, share) => sum + share.value, 0);
  const ranked = [...shares].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const share of ranked.slice(0, amount - totalRounded)) {
    share.value++;
  }
  return shares.map((share) => share.value);
}
