/**
 * The rates the page answers with, computed as the law does and checked against
 * what the DAS charged.
 *
 * The law (LC 123/2006, art. 18, §§1º and 1º-A) takes the revenue of the 12
 * months before the período de apuração (RBT12), finds the faixa of the Anexo,
 * and computes
 *
 *   effective = (RBT12 × nominal − deduction) / RBT12
 *
 * The DAS is that rate times the month's revenue, rounded to the cent per tax. So
 * DAS ÷ revenue gives the same rate back, except for the cents. Neither the DAS
 * paid nor any earlier rate enters the computation: only the revenue does.
 *
 * When the Anexo can be computed (III or V, the Fator r ones) and agrees with the
 * DAS, the answer is the law's figure, which has no cent rounding in it. When it
 * cannot be computed, or disagrees (another Anexo, a municipal ISS benefit,
 * export revenue...), the answer is the DAS: what was actually charged.
 */
import { computeAnexo, FATOR_R_ANEXO_III, type Anexo, type AnexoCheck } from "./anexos";
import { monthAfter, monthsBefore, RATE_TOLERANCE, type MonthValue, type PgdasResult } from "./pgdas";

export interface NextPeriod {
  /** "MM/AAAA": the período de apuração after the statement's. */
  period: string;
  /** The 12 months its RBT12 adds up, oldest first; the last is the statement's own RPA. */
  months: MonthValue[];
  /** Cents. */
  rbt12: number;
  /** By the same Anexo: the Fator r of the next period needs a payroll this statement does not have. */
  check: AnexoCheck | null;
}

export interface Rates {
  /** Where `total` and `iss` come from. */
  source: "lei" | "extrato";
  /** Unrounded %. */
  total: number;
  /** Unrounded %; null when the ISS is outside the DAS. */
  iss: number | null;
  anexo: Anexo | null;
  /** FS12 ÷ RBT12, when the statement has both. */
  fatorR: number | null;
  /** Cents: the RBT12 the law uses (RBT12p in the first year of activity). */
  base: number | null;
  check: AnexoCheck | null;
  /** The table and the DAS give the same rates, within RATE_TOLERANCE. */
  agrees: boolean;
  next: NextPeriod | null;
}

const anexoFor = (result: PgdasResult, base: number | null): { anexo: Anexo | null; fatorR: number | null } => {
  const fatorR = base && result.payroll12 !== null ? result.payroll12 / base : null;
  if (result.anexo === "III" || result.anexo === "V") return { anexo: result.anexo, fatorR };
  if (result.anexo === null && fatorR !== null) return { anexo: fatorR >= FATOR_R_ANEXO_III ? "III" : "V", fatorR };
  return { anexo: null, fatorR };
};

export const resolveRates = (result: PgdasResult): Rates => {
  const year = Number(result.period.slice(3));
  const base = result.rbt12p ?? result.rbt12;
  const { anexo, fatorR } = anexoFor(result, base);
  const check =
    anexo && base ? computeAnexo({ year, rbt12: base / 100, anexo, aboveSublimit: result.issOutside }) : null;
  const agrees =
    check !== null &&
    Math.abs(check.total - result.totalExact) <= RATE_TOLERANCE &&
    Math.abs(check.iss - result.issExact) <= RATE_TOLERANCE;

  // RBT12 of the next period: drop the oldest month, add this one's revenue. Not in
  // the first year, where the RBT12 is proportional and a plain sum says nothing.
  let next: NextPeriod | null = null;
  if (result.rbt12p === null && result.rbt12FromMonths !== null) {
    const period = monthAfter(result.period);
    const earlier = monthsBefore(result.period, 11).map((month) =>
      result.previousRevenue.find((item) => item.month === month),
    );
    if (earlier.every(Boolean)) {
      const months = [...(earlier as MonthValue[]), { month: result.period, value: result.declaredRevenue }];
      const rbt12 = months.reduce((sum, item) => sum + item.value, 0);
      next = {
        period,
        months,
        rbt12,
        check: anexo
          ? computeAnexo({ year: Number(period.slice(3)), rbt12: rbt12 / 100, anexo, aboveSublimit: result.issOutside })
          : null,
      };
    }
  }

  return agrees
    ? { source: "lei", total: check.total, iss: check.outside ? null : check.iss, anexo, fatorR, base, check, agrees, next }
    : {
        source: "extrato",
        total: result.totalExact,
        iss: result.iss ? result.issExact : null,
        anexo,
        fatorR,
        base,
        check,
        agrees,
        next,
      };
};
