import { describe, expect, it } from "vitest";
import { allocate, applyRate, basisPointsToPercent, percentToBasisPoints, rupiah } from "../money";

describe("money", () => {
  it("formats whole rupiah using Indonesian locale", () => {
    expect(rupiah(0).replace(/\u00a0/g, " ")).toBe("Rp 0");
    expect(rupiah(48_000).replace(/\u00a0/g, " ")).toBe("Rp 48.000");
    expect(rupiah(1_250_000).replace(/\u00a0/g, " ")).toBe("Rp 1.250.000");
  });

  it("converts percentages to and from basis points without floating-point drift", () => {
    expect(percentToBasisPoints(10)).toBe(1000);
    expect(percentToBasisPoints("10.50")).toBe(1050);
    expect(percentToBasisPoints("11.15")).toBe(1115);
    expect(basisPointsToPercent(1050)).toBe("10.50");
    expect(basisPointsToPercent(0)).toBe("0.00");
    expect(() => percentToBasisPoints("abc")).toThrow(RangeError);
    expect(() => basisPointsToPercent(10.5)).toThrow(RangeError);
  });

  it("applies basis-point rates cleanly", () => {
    expect(applyRate(100_000, 1000)).toBe(10_000);
    expect(applyRate(33_333, 1000)).toBe(3_333);
    expect(applyRate(55_555, 500)).toBe(2_778);
  });

  it("allocates integers proportionally with largest remainder and preserves exact sum", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(101, [1, 1, 1])).toEqual([34, 34, 33]);
    expect(allocate(10_000, [1, 2, 3])).toEqual([1667, 3333, 5000]);
    expect(allocate(50_000, [0, 0, 0])).toEqual([0, 0, 0]);

    const large = allocate(99_999_999, [13, 27, 41, 19]);
    expect(large.reduce((a, b) => a + b, 0)).toBe(99_999_999);
  });
});
