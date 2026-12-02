// Final prices, from the Combined Master Document section 11 and the Story Guide (decided 1 Dec 2026).
// Prices and targets are team assumptions, not yet tested with customers. No discounts for now.

export type Plan = {
  id: string;
  name: string;
  band: string; // collateral protected
  price: string;
  perMonth?: string;
  includes: string[];
  example: string;
};

export const lenderPlans: Plan[] = [
  {
    id: "community",
    name: "Community",
    band: "Under £25m",
    price: "Free",
    includes: ["Unlimited registrations", "Verify requests to other lenders", "Web dashboard", "Checks: 5 free, then pay per check (capped)", "No Watch alerts"],
    example: "Kestrel Loans, £18m book, while it starts out",
  },
  {
    id: "lite",
    name: "Lite",
    band: "Under £25m",
    price: "£5,000",
    perMonth: "about £417 a month",
    includes: ["Everything: unlimited registrations and checks", "Watch alerts when your pledged asset is checked", "Verify requests", "Yearly audit report", "Email support"],
    example: "Fern & Co Finance, £22m book",
  },
  {
    id: "essentials",
    name: "Essentials",
    band: "£25m – £100m",
    price: "£10,000",
    perMonth: "about £850 a month",
    includes: ["Everything in Lite, for a larger book"],
    example: "Oakfield Lending, £70m book",
  },
  {
    id: "starter",
    name: "Starter",
    band: "£100m – £500m",
    price: "£30,000",
    includes: ["Everything in Essentials", "Priority support"],
    example: "Elm Street Credit, £300m",
  },
  {
    id: "growth",
    name: "Growth",
    band: "£500m – £2bn",
    price: "£75,000",
    includes: ["Everything in Starter", "API connection to your loan system"],
    example: "Northgate Capital, £1.2bn",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    band: "Over £2bn",
    price: "From £150,000",
    includes: ["Everything in Growth", "Several legal entities on one contract", "Dedicated contact", "Custom reports"],
    example: "A large bank or fund",
  },
];

export type Recommendation = { plan: Plan; yearly: number | null; note: string };

/** Recommend a lender plan from collateral protected (in £m) and checks needed per year. */
export function recommendPlan(bookMillions: number, checksPerYear: number): Recommendation {
  const p = (id: string) => lenderPlans.find((x) => x.id === id)!;
  if (bookMillions < 25) {
    if (checksPerYear <= 35) {
      const paid = Math.max(0, Math.min(checksPerYear, 35) - 5);
      return {
        plan: p("community"),
        yearly: Math.round(paid * 5.5 * 100) / 100,
        note:
          paid === 0
            ? "Registration is free and your first 5 checks each year are free. You won't get Watch alerts."
            : `Registration is free; ${paid} checks beyond the free 5 cost £5.50 each. No Watch alerts. Lite gives you everything for £5,000.`,
      };
    }
    return {
      plan: p("lite"),
      yearly: 5000,
      note: "Without a plan, checks are capped at 35 a year, which isn't enough to lend regularly. Lite includes unlimited checks and Watch alerts.",
    };
  }
  if (bookMillions <= 100) return { plan: p("essentials"), yearly: 10000, note: "Unlimited registrations and checks, Watch alerts and Verify." };
  if (bookMillions <= 500) return { plan: p("starter"), yearly: 30000, note: "Unlimited registrations and checks, plus priority support." };
  if (bookMillions <= 2000) return { plan: p("growth"), yearly: 75000, note: "Adds an API connection to your loan system." };
  return { plan: p("enterprise"), yearly: null, note: "Priced case by case from £150,000 a year, with several legal entities on one contract." };
}

export const portfolioCheckPrice = (loans: number) => Math.max(2500, Math.min(50000, Math.round(loans * 5.5 * 100) / 100));
export const auditPrice = (audits: number) => ({ perAudit: audits * 1000, unlimited: 20000, best: Math.min(audits * 1000, 20000) });

export const gbp = (n: number) =>
  n.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: n % 1 === 0 ? 0 : 2 });
