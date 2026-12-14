import { describe, expect, it } from "vitest";
import { changedTotals, summarizeBill } from "../split";

describe("split", () => {
  const members = [
    { id: "raka", name: "Raka" },
    { id: "nadia", name: "Nadia" },
    { id: "dimas", name: "Dimas" },
  ];

  it("splits items equally among eaters and spreads tax & service proportionally", () => {
    const result = summarizeBill({
      taxBp: 1000,
      serviceBp: 500,
      members,
      items: [
        { price: 48_000, qty: 2, eaterIds: ["raka", "nadia"] }, // 96_000 → 48k, 48k
        { price: 18_000, qty: 2, eaterIds: ["nadia", "dimas"] }, // 36_000 → 18k, 18k
        { price: 36_000, qty: 1, eaterIds: ["raka", "nadia", "dimas"] }, // 36_000 → 12k, 12k, 12k
      ],
    });

    expect(result.subtotal).toBe(168_000);
    expect(result.tax).toBe(16_800);
    expect(result.service).toBe(8_400);
    expect(result.total).toBe(193_200);
    expect(result.unassigned).toBe(0);

    const byId = Object.fromEntries(result.members.map((m) => [m.id, m]));
    expect(byId.raka.subtotal).toBe(60_000);
    expect(byId.nadia.subtotal).toBe(78_000);
    expect(byId.dimas.subtotal).toBe(30_000);

    const sumMembers = result.members.reduce((sum, m) => sum + m.total, 0);
    expect(sumMembers).toBe(result.total);
  });

  it("handles remainder distribution cleanly without losing a single rupiah", () => {
    const result = summarizeBill({
      taxBp: 1100, // 11%
      serviceBp: 550, // 5.5%
      members,
      items: [
        { price: 10_001, qty: 1, eaterIds: ["raka", "nadia", "dimas"] },
      ],
    });

    expect(result.subtotal).toBe(10_001);
    expect(result.members.reduce((s, m) => s + m.subtotal, 0)).toBe(result.subtotal);
    expect(result.members.reduce((s, m) => s + m.tax, 0)).toBe(result.tax);
    expect(result.members.reduce((s, m) => s + m.service, 0)).toBe(result.service);
    expect(result.members.reduce((s, m) => s + m.total, 0)).toBe(result.total);
  });

  it("tracks unassigned items separately without assigning them to members", () => {
    const result = summarizeBill({
      taxBp: 1000,
      serviceBp: 0,
      members,
      items: [
        { price: 50_000, qty: 1, eaterIds: [] },
        { price: 50_000, qty: 1, eaterIds: ["raka"] },
      ],
    });

    expect(result.subtotal).toBe(100_000);
    expect(result.unassigned).toBe(50_000);
    expect(result.tax).toBe(10_000);
    expect(result.members.find((m) => m.id === "raka")?.total).toBe(55_000);
    expect(result.members.find((m) => m.id === "nadia")?.total).toBe(0);
  });

  it("detects only members whose total changed", () => {
    const before = {
      taxBp: 1000,
      serviceBp: 0,
      members,
      items: [
        { price: 20_000, qty: 1, eaterIds: ["raka"] },
        { price: 30_000, qty: 1, eaterIds: ["nadia"] },
      ],
    };
    const after = {
      ...before,
      items: [
        { price: 25_000, qty: 1, eaterIds: ["raka"] },
        { price: 30_000, qty: 1, eaterIds: ["nadia"] },
      ],
    };

    expect(changedTotals(before, after)).toEqual(["raka"]);
  });
});
