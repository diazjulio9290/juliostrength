const plans = [
  { months: 3, price: 900 },
  { months: 6, price: 1500 },
  { months: 12, price: 3000 },
] as const;

export type Plan = (typeof plans)[number];

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const formatPrice = (amount: number) => usd.format(amount);

export default plans;
