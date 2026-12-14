import { allocate, applyRate } from "./money";

export type SplitMember = { id: string };
export type SplitItem = { price: number; qty: number; eaterIds: string[] };
export type SplitInput<M extends SplitMember> = {
  taxBp: number;
  serviceBp: number;
  members: M[];
  items: SplitItem[];
};

export type MemberShare<M> = M & { subtotal: number; tax: number; service: number; total: number };

/**
 * Splits every item equally among its eaters, then spreads tax and service
 * proportionally to each member's subtotal. Items without eaters are reported
 * as `unassigned` (they still carry their share of tax and service).
 */
export function summarizeBill<M extends SplitMember>(bill: SplitInput<M>) {
  const subtotals = new Map(bill.members.map((member) => [member.id, 0]));
  let unassigned = 0;

  for (const item of bill.items) {
    const amount = item.price * item.qty;
    const eaters = bill.members.filter((member) => item.eaterIds.includes(member.id));
    if (!eaters.length) {
      unassigned += amount;
      continue;
    }
    const shares = allocate(amount, eaters.map(() => 1));
    eaters.forEach((member, index) => subtotals.set(member.id, (subtotals.get(member.id) ?? 0) + shares[index]));
  }

  const weights = bill.members.map((member) => subtotals.get(member.id) ?? 0);
  const subtotal = weights.reduce((sum, value) => sum + value, unassigned);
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
