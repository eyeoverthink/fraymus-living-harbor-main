// Living City: the money. Every credit has a sender and a receiver.
import type { Ledger } from './types.ts';

export const OUTSIDE = 'outside';
export const TOWN = 'town';
export const PLAYER = 'player';
export const citizenAccount = (id: string) => `citizen:${id}`;
export const shopAccount = (id: string) => `shop:${id}`;

const KEEP_RECENT = 200;

export function createLedger(): Ledger {
  return { balances: {}, recent: [], count: 0 };
}

export function balanceOf(ledger: Ledger, account: string): number {
  return ledger.balances[account] ?? 0;
}

/**
 * Move whole credits from one account to another. Returns false and changes nothing if
 * the amount is not a positive whole number or the sender cannot cover it. Only
 * "outside" may go below zero.
 */
export function transfer(ledger: Ledger, atMin: number, from: string, to: string, amount: number, memo: string): boolean {
  if (!Number.isInteger(amount) || amount <= 0 || from === to) return false;
  if (from !== OUTSIDE && balanceOf(ledger, from) < amount) return false;
  ledger.balances[from] = balanceOf(ledger, from) - amount;
  ledger.balances[to] = balanceOf(ledger, to) + amount;
  ledger.recent.push({ atMin, from, to, amount, memo });
  if (ledger.recent.length > KEEP_RECENT) ledger.recent.splice(0, ledger.recent.length - KEEP_RECENT);
  ledger.count += 1;
  return true;
}

/** Must always be 0. If it is not, money was made or lost somewhere. */
export function ledgerTotal(ledger: Ledger): number {
  let sum = 0;
  for (const key of Object.keys(ledger.balances)) sum += ledger.balances[key];
  return sum;
}

/** How much the outside world has put into the city so far, net. */
export function netInflow(ledger: Ledger): number {
  return -balanceOf(ledger, OUTSIDE);
}
