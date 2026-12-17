import { allocate, applyRate } from "./money";

export type ChargeMode = "BILL" | "PER_ITEM";
export type SplitMember = { id: string };
export type SplitItem = {
  price: number;
  qty: number;
  eaterIds: string[];
  taxBp?: number;
  serviceBp?: number;
};
export type SplitInput<M extends SplitMember> = {
  chargeMode?: ChargeMode;
  taxBp: number;
  serviceBp: number;
  members: M[];
  items: SplitItem[];
};

export type MemberShare<M> = M & { subtotal: number; tax: number; service: number; total: number };

/**
 * Splits every item equally among its eaters, then applies tax and service either:
 * - `BILL` (default): one rate on the entire bill subtotal, spread proportionally to each member's subtotal.
 * - `PER_ITEM`: each item's own tax and service rate is calculated on that item and split equally among its eaters.
 * Items without eaters are reported as `unassigned` (while still included in bill totals).
 */
export function summarizeBill<M extends SplitMember>(bill: SplitInput<M>) {
  const mode: ChargeMode = bill.chargeMode ?? "BILL";
  const subtotals = new Map(bill.members.map((member) => [member.id, 0]));
  const itemTaxes = new Map(bill.members.map((member) => [member.id, 0]));
  const itemServices = new Map(bill.members.map((member) => [member.id, 0]));
  let unassigned = 0;
  let totalItemTax = 0;
  let totalItemService = 0;

  for (const item of bill.items) {
    const amount = item.price * item.qty;
    const eaters = bill.members.filter((member) => item.eaterIds.includes(member.id));
    const itemTax = mode === "PER_ITEM" ? applyRate(amount, item.taxBp ?? 0) : 0;
    const itemService = mode === "PER_ITEM" ? applyRate(amount, item.serviceBp ?? 0) : 0;

    if (mode === "PER_ITEM") {
      totalItemTax += itemTax;
      totalItemService += itemService;
    }

    if (!eaters.length) {
      unassigned += amount;
      continue;
    }

    const ones = eaters.map(() => 1);
    const shares = allocate(amount, ones);
    eaters.forEach((member, index) => {
      subtotals.set(member.id, (subtotals.get(member.id) ?? 0) + shares[index]);
    });

    if (mode === "PER_ITEM") {
      const taxParts = allocate(itemTax, ones);
      const serviceParts = allocate(itemService, ones);
      eaters.forEach((member, index) => {
        itemTaxes.set(member.id, (itemTaxes.get(member.id) ?? 0) + taxParts[index]);
        itemServices.set(member.id, (itemServices.get(member.id) ?? 0) + serviceParts[index]);
      });
    }
  }

  const weights = bill.members.map((member) => subtotals.get(member.id) ?? 0);
  const subtotal = weights.reduce((sum, value) => sum + value, unassigned);

  if (mode === "PER_ITEM") {
    const members: MemberShare<M>[] = bill.members.map((member, index) => {
      const memberTax = itemTaxes.get(member.id) ?? 0;
      const memberService = itemServices.get(member.id) ?? 0;
      return {
        ...member,
        subtotal: weights[index],
        tax: memberTax,
        service: memberService,
        total: weights[index] + memberTax + memberService,
      };
    });

    return {
      subtotal,
      tax: totalItemTax,
      service: totalItemService,
      total: subtotal + totalItemTax + totalItemService,
      members,
      unassigned,
    };
  }

  const tax = applyRate(subtotal, bill.taxBp);
  const service = applyRate(subtotal, bill.serviceBp);
  const taxShares = allocate(tax, [...weights, unassigned]);
  const serviceShares = allocate(service, [...weights, unassigned]);
  const members: MemberShare<M>[] = bill.members.map((member, index) => ({
    ...member,
    subtotal: weights[index],
    tax: taxShares[index],
    service: serviceShares[index],
    total: weights[index] + taxShares[index] + serviceShares[index],
  }));

  return { subtotal, tax, service, total: subtotal + tax + service, members, unassigned };
}

/** Returns the ids of members whose total differs between two bill states. */
export function changedTotals<M extends SplitMember>(before: SplitInput<M>, after: SplitInput<M>) {
  const previous = new Map(summarizeBill(before).members.map((member) => [member.id, member.total]));
  return summarizeBill(after).members
    .filter((member) => member.total !== (previous.get(member.id) ?? 0))
    .map((member) => member.id);
}
