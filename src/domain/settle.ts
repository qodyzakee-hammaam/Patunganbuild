export type Balance = { id: string; amount: number };
export type Transfer = { from: string; to: string; amount: number };

/**
 * Greedy minimum-transfer settlement. A positive balance means the person is owed
 * money; a negative balance means the person owes money. Balances must sum to zero.
 * Repeatedly matches the largest debtor with the largest creditor.
 */
export function settle(balances: Balance[]): Transfer[] {
  for (const balance of balances) {
    if (!Number.isSafeInteger(balance.amount)) throw new RangeError("Saldo harus bilangan bulat rupiah.");
  }
  if (balances.reduce((sum, balance) => sum + balance.amount, 0) !== 0) {
    throw new RangeError("Total saldo harus nol.");
  }

  const byLargest = (a: Balance, b: Balance) => b.amount - a.amount || a.id.localeCompare(b.id);
  const creditors = balances.filter((b) => b.amount > 0).map((b) => ({ ...b })).sort(byLargest);
  const debtors = balances.filter((b) => b.amount < 0).map((b) => ({ id: b.id, amount: -b.amount })).sort(byLargest);
  const transfers: Transfer[] = [];

  while (creditors.length && debtors.length) {
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);
    transfers.push({ from: debtor.id, to: creditor.id, amount });
    creditor.amount -= amount;
    debtor.amount -= amount;
    if (!creditor.amount) creditors.shift();
    if (!debtor.amount) debtors.shift();
    creditors.sort(byLargest);
    debtors.sort(byLargest);
  }
  return transfers;
}

/**
 * Builds settlement transfers for a bill paid in full by the Host:
 * every other member owes the Host their own total.
 */
export function settleWithHost(hostId: string, totals: { id: string; total: number }[]) {
  const owed = totals.filter((member) => member.id !== hostId && member.total > 0);
  const hostAmount = owed.reduce((sum, member) => sum + member.total, 0);
  return settle([{ id: hostId, amount: hostAmount }, ...owed.map((member) => ({ id: member.id, amount: -member.total }))]);
}
