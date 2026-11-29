/**
 * La misma cuenta que `src/sales/mortgage/mortgage.ts` del backend, para que
 * la cuota cambie en el acto al mover los controles. Las reglas (topes de ley,
 * tasa de referencia, seguros, gastos) las sirve el backend en
 * `GET /sales/mortgage/rules`; estas son solo las de respaldo mientras llegan.
 * El PDF del correo se recalcula en el backend con su propia copia.
 */

export interface MortgageRules {
  minDownPaymentPct: { vis: number; noVis: number };
  maxDownPaymentPct: number;
  years: { min: number; max: number; default: number };
  annualRatePct: { min: number; max: number; default: number };
  maxIncomeShare: number;
  lifeInsuranceMonthlyRate: number;
  propertyInsuranceMonthlyRate: number;
  closingCostsRate: number;
}

export const FALLBACK_RULES: MortgageRules = {
  minDownPaymentPct: { vis: 20, noVis: 30 },
  maxDownPaymentPct: 90,
  years: { min: 5, max: 30, default: 15 },
  annualRatePct: { min: 0, max: 40, default: 12 },
  maxIncomeShare: 0.3,
  lifeInsuranceMonthlyRate: 0.0005,
  propertyInsuranceMonthlyRate: 0.0002,
  closingCostsRate: 0.025,
};

export interface MortgageInput {
  price: number;
  downPaymentPct: number;
  years: number;
  annualRatePct: number;
  vis: boolean;
}

export interface MortgageResult {
  downPayment: number;
  loanAmount: number;
  months: number;
  monthlyInstallment: number;
  firstMonthPayment: number;
  requiredMonthlyIncome: number;
  totalInterest: number;
  totalInsurance: number;
  closingCosts: number;
  extraCosts: number;
  totalCost: number;
}

export const minDownPaymentPct = (vis: boolean, rules: MortgageRules) =>
  vis ? rules.minDownPaymentPct.vis : rules.minDownPaymentPct.noVis;

export function simulateMortgage(
  input: MortgageInput,
  rules: MortgageRules,
): MortgageResult | null {
  if (!(input.price > 0)) return null;

  const downPayment = (input.price * input.downPaymentPct) / 100;
  const loanAmount = input.price - downPayment;
  const months = Math.round(input.years) * 12;
  const rate = Math.pow(1 + input.annualRatePct / 100, 1 / 12) - 1;
  const installment =
    months <= 0
      ? 0
      : rate === 0
        ? loanAmount / months
        : (loanAmount * rate) / (1 - Math.pow(1 + rate, -months));
  const propertyInsurance = input.price * rules.propertyInsuranceMonthlyRate;

  let balance = loanAmount;
  let totalInterest = 0;
  let totalInsurance = 0;
  let firstLife = 0;

  for (let month = 1; month <= months; month++) {
    const interest = balance * rate;
    const principal = month === months ? balance : installment - interest;
    const life = balance * rules.lifeInsuranceMonthlyRate;
    if (month === 1) firstLife = life;
    balance = Math.max(0, balance - principal);
    totalInterest += interest;
    totalInsurance += life + propertyInsurance;
  }

  const firstMonthPayment = installment + firstLife + propertyInsurance;
  const closingCosts = input.price * rules.closingCostsRate;
  const extraCosts = totalInsurance + closingCosts;

  return {
    downPayment,
    loanAmount,
    months,
    monthlyInstallment: installment,
    firstMonthPayment,
    requiredMonthlyIncome: firstMonthPayment / rules.maxIncomeShare,
    totalInterest,
    totalInsurance,
    closingCosts,
    extraCosts,
    totalCost: downPayment + loanAmount + totalInterest + extraCosts,
  };
}
