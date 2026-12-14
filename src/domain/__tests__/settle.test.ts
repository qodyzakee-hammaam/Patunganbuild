import { describe, expect, it } from "vitest";
import { settle, settleWithHost } from "../settle";

describe("settle", () => {
  it("computes minimum greedy transfers that zero out all balances", () => {
    const transfers = settle([
      { id: "a", amount: 70_000 },
      { id: "b", amount: 30_000 },
      { id: "c", amount: -60_000 },
      { id: "d", amount: -40_000 },
    ]);

    expect(transfers).toEqual([
      { from: "c", to: "a", amount: 60_000 },
      { from: "d", to: "b", amount: 30_000 },
      { from: "d", to: "a", amount: 10_000 },
    ]);
  });

  it("returns no transfers when everyone is already settled", () => {
    expect(settle([{ id: "a", amount: 0 }, { id: "b", amount: 0 }])).toEqual([]);
  });

  it("rejects non-zero sums or fractional rupiah", () => {
    expect(() => settle([{ id: "a", amount: 10_000 }, { id: "b", amount: -9_999 }])).toThrow(RangeError);
    expect(() => settle([{ id: "a", amount: 10.5 }, { id: "b", amount: -10.5 }])).toThrow(RangeError);
  });

  it("builds host settlement transfers excluding zero-balance members and the host", () => {
    const transfers = settleWithHost("host", [
      { id: "host", total: 60_000 },
      { id: "nadia", total: 89_700 },
      { id: "dimas", total: 34_500 },
      { id: "guest", total: 0 },
    ]);

    expect(transfers).toEqual([
      { from: "nadia", to: "host", amount: 89_700 },
      { from: "dimas", to: "host", amount: 34_500 },
    ]);
  });
});
