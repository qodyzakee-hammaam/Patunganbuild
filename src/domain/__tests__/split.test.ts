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

  it("calculates tax and service per item in PER_ITEM mode without taxing tax-free items", () => {
    const result = summarizeBill({
      chargeMode: "PER_ITEM",
      taxBp: 1000, // ignored in PER_ITEM mode
      serviceBp: 500, // ignored in PER_ITEM mode
      members,
      items: [
        // Raka & Nadia share taxed food (10% tax + 5% service on 100_000 = 10k tax, 5k service)
        { price: 50_000, qty: 2, eaterIds: ["raka", "nadia"], taxBp: 1000, serviceBp: 500 },
        // Dimas only orders tax-free mineral water (0% tax, 0% service)
        { price: 10_000, qty: 1, eaterIds: ["dimas"], taxBp: 0, serviceBp: 0 },
      ],
    });

    expect(result.subtotal).toBe(110_000);
    expect(result.tax).toBe(10_000);
    expect(result.service).toBe(5_000);
    expect(result.total).toBe(125_000);

    const byId = Object.fromEntries(result.members.map((m) => [m.id, m]));
    expect(byId.raka).toMatchObject({ subtotal: 50_000, tax: 5_000, service: 2_500, total: 57_500 });
    expect(byId.nadia).toMatchObject({ subtotal: 50_000, tax: 5_000, service: 2_500, total: 57_500 });
    expect(byId.dimas).toMatchObject({ subtotal: 10_000, tax: 0, service: 0, total: 10_000 });
    expect(result.members.reduce((sum, m) => sum + m.total, 0)).toBe(result.total);
  });

  it("handles remainder and unassigned items accurately in PER_ITEM mode", () => {
    const result = summarizeBill({
      chargeMode: "PER_ITEM",
      taxBp: 0,
      serviceBp: 0,
      members,
      items: [
        { price: 10_000, qty: 1, eaterIds: ["raka", "nadia", "dimas"], taxBp: 1000, serviceBp: 0 },
        { price: 20_000, qty: 1, eaterIds: [], taxBp: 1000, serviceBp: 500 },
      ],
    });

    expect(result.subtotal).toBe(30_000);
    expect(result.unassigned).toBe(20_000);
    expect(result.tax).toBe(3_000);
    expect(result.service).toBe(1_000);
    expect(result.total).toBe(34_000);
    expect(result.members.reduce((s, m) => s + m.subtotal, 0)).toBe(10_000);
    expect(result.members.reduce((s, m) => s + m.tax, 0)).toBe(1_000);
  });
});
