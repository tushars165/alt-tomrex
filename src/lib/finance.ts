import { useSyncExternalStore } from "react";

export const MIN_PAYMENT = 5;
/** Flat convenience fee charged per card payment. */
export const SERVICE_FEE = 1.5;

const DAY = 86400000;
const ago = (d: number) => new Date(Date.now() - d * DAY).toISOString();

export interface Txn { id: string; date: string; description: string; debit: number; credit: number }
export interface ResAccount { id: string; name: string; open: boolean; txns: Txn[] }

export const residentialAccounts: ResAccount[] = [
  { id: "ra1", name: "Resident Trust", open: true, txns: [
    { id: "t1", date: ago(20), description: "Opening deposit", debit: 0, credit: 1000 },
    { id: "t2", date: ago(12), description: "Commissary", debit: 45.5, credit: 0 },
    { id: "t3", date: ago(5), description: "Payroll — Riverside Logistics", debit: 0, credit: 380 },
    { id: "t4", date: ago(2), description: "Bus pass", debit: 100, credit: 0 },
  ] },
  { id: "ra2", name: "Savings", open: true, txns: [
    { id: "t5", date: ago(15), description: "Mandatory savings", debit: 0, credit: 200 },
    { id: "t6", date: ago(1), description: "Mandatory savings", debit: 0, credit: 120 },
  ] },
  { id: "ra3", name: "Subsistence", open: true, txns: [{ id: "t7", date: ago(3), description: "Weekly subsistence", debit: 85.25, credit: 0 }] },
  { id: "ra4", name: "Intake Deposit", open: false, txns: [
    { id: "t8", date: ago(60), description: "Deposit", debit: 0, credit: 50 },
    { id: "t9", date: ago(40), description: "Refund to trust", debit: 50, credit: 0 },
  ] },
];

/** Ledger rows with a running balance, oldest first. */
export function ledger(txns: Txn[]) {
  let bal = 0;
  return [...txns].sort((a, b) => a.date.localeCompare(b.date)).map((t) => ({ ...t, balance: (bal = Math.round((bal + t.credit - t.debit) * 100) / 100) }));
}
export const accountBalance = (a: ResAccount) => ledger(a.txns).at(-1)?.balance ?? 0;

export interface Service { id: string; name: string; due: number }
export interface Enrollment { id: string; program: string; services: Service[] }
export const enrollments: Enrollment[] = [
  { id: "e1", program: "Community Supervision", services: [{ id: "sv1", name: "Monthly Supervision Fee", due: 60 }, { id: "sv2", name: "Drug Testing", due: 25 }] },
  { id: "e2", program: "Electronic Monitoring", services: [{ id: "sv3", name: "GPS Ankle Monitor", due: 105 }] },
  { id: "e3", program: "Restitution", services: [{ id: "sv4", name: "Court-Ordered Restitution", due: 2450.75 }] },
];

export function validateAmounts(amounts: Record<string, number>): string | null {
  const entered = Object.values(amounts).filter((v) => v > 0);
  if (entered.length === 0) return `Enter at least ${"$5.00"} to pay.`;
  if (entered.some((v) => v < MIN_PAYMENT)) return "Each payment amount must be at least $5.00.";
  const total = entered.reduce((a, b) => a + b, 0);
  if (total < MIN_PAYMENT) return "Minimum payment is $5.00.";
  return null;
}

export type Brand = "Visa" | "Mastercard";
export interface Card { id: string; brand: Brand; last4: string; exp: string; zip: string; address: string }
export interface Payment { id: string; date: string; principal: number; fee: number; cardId: string; brand: Brand; last4: string; authCode: string; txnId: string; items: { name: string; amount: number }[] }

export function brandOf(num: string): Brand | null {
  const n = num.replace(/\D/g, "");
  if (/^4/.test(n)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(n)) return "Mastercard";
  return null;
}
export function luhn(num: string) {
  const d = num.replace(/\D/g, ""); let sum = 0;
  for (let i = 0; i < d.length; i++) { let x = Number(d[d.length - 1 - i]); if (i % 2) { x *= 2; if (x > 9) x -= 9; } sum += x; }
  return d.length >= 13 && sum % 10 === 0;
}
export function validateNewCard(c: { number: string; exp: string; cvv: string; zip: string }, now = new Date()): string | null {
  if (!luhn(c.number) || !brandOf(c.number)) return "Enter a valid Visa or Mastercard number.";
  const m = /^(\d{2})\/(\d{2})$/.exec(c.exp);
  if (!m) return "Expiry must be MM/YY.";
  const mm = Number(m[1]), yy = 2000 + Number(m[2]);
  if (mm < 1 || mm > 12 || new Date(yy, mm, 1) <= now) return "Card is expired.";
  if (!/^\d{3,4}$/.test(c.cvv)) return "CVV must be 3 or 4 digits.";
  if (!/^\d{5}$/.test(c.zip)) return "Billing ZIP must be 5 digits.";
  return null;
}
export const mask = (last4: string) => `**** **** **** ${last4}`;

interface State { cards: Card[]; payments: Payment[] }
let state: State = {
  cards: [
    { id: "c1", brand: "Visa", last4: "4242", exp: "08/28", zip: "62701", address: "12 Main St, Springfield, IL" },
    { id: "c2", brand: "Mastercard", last4: "5100", exp: "11/27", zip: "62702", address: "12 Main St, Springfield, IL" },
  ],
  payments: [
    { id: "p1", date: ago(30), principal: 60, fee: SERVICE_FEE, cardId: "c1", brand: "Visa", last4: "4242", authCode: "A81K2Q", txnId: "MRD-7741203", items: [{ name: "Monthly Supervision Fee", amount: 60 }] },
    { id: "p2", date: ago(9), principal: 130, fee: SERVICE_FEE, cardId: "c2", brand: "Mastercard", last4: "5100", authCode: "B22LX9", txnId: "MRD-7799518", items: [{ name: "GPS Ankle Monitor", amount: 105 }, { name: "Drug Testing", amount: 25 }] },
  ],
};
const DEMO_STATE = state;
const ls = new Set<() => void>();
const set = (s: State) => { state = s; ls.forEach((l) => l()); };
/** Puts the built-in demo cards and payments back (used when the backend tables are not set up yet). */
export const restoreDemoFinance = () => set(DEMO_STATE);
export const useFinance = () => useSyncExternalStore((l) => { ls.add(l); return () => ls.delete(l); }, () => state, () => state);
export const getFinance = () => state;

export function addCard(c: { number: string; exp: string; zip: string }): Card {
  const digits = c.number.replace(/\D/g, "");
  const card: Card = { id: `c${Date.now()}`, brand: brandOf(digits)!, last4: digits.slice(-4), exp: c.exp, zip: c.zip, address: "" };
  set({ ...state, cards: [...state.cards, card] }); return card;
}
export const setCards = (cards: Card[]) => set({ ...state, cards });
export const setPayments = (payments: Payment[]) => set({ ...state, payments });
export const removeCard = (id: string) => set({ ...state, cards: state.cards.filter((c) => c.id !== id) });
export const updateBilling = (id: string, address: string, zip: string) =>
  set({ ...state, cards: state.cards.map((c) => c.id === id ? { ...c, address, zip } : c) });

const rand = (n: number, chars = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789") => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
export function recordPayment(card: Pick<Card, "id" | "brand" | "last4">, items: { name: string; amount: number }[]): Payment {
  const principal = Math.round(items.reduce((a, b) => a + b.amount, 0) * 100) / 100;
  const p: Payment = { id: `p${Date.now()}`, date: new Date().toISOString(), principal, fee: SERVICE_FEE, cardId: card.id, brand: card.brand, last4: card.last4,
    authCode: rand(6), txnId: `MRD-${rand(7, "0123456789")}`, items };
  set({ ...state, payments: [p, ...state.payments] }); return p;
}
