import {
  CONDITIONS,
  healthAnswersSchema,
  rawProfileSchema,
  type RawProfile,
} from '@datashadow/shared';
import { z } from 'zod';

export const identitySchema = rawProfileSchema.pick({
  fullName: true,
  pan: true,
  aadhaar: true,
  dob: true,
  phone: true,
  email: true,
  pincode: true,
});

export const incomeSchema = rawProfileSchema.pick({
  employmentType: true,
  monthlyIncome: true,
  existingEmi: true,
  notes: true,
});

export const loanSchema = rawProfileSchema.pick({
  loanAmount: true,
  tenureMonths: true,
  purpose: true,
});

export const coverSchema = z
  .object({
    coverOptIn: z.boolean(),
    heightCm: z.number().optional(),
    weightKg: z.number().optional(),
    smoker: z.boolean(),
    conditions: z.array(z.enum(CONDITIONS)),
    hospitalized2y: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.coverOptIn) return;
    if (v.heightCm === undefined || v.heightCm < 100 || v.heightCm > 250) {
      ctx.addIssue({
        code: 'custom',
        path: ['heightCm'],
        message: 'Enter height between 100 and 250 cm',
      });
    }
    if (v.weightKg === undefined || v.weightKg < 25 || v.weightKg > 250) {
      ctx.addIssue({
        code: 'custom',
        path: ['weightKg'],
        message: 'Enter weight between 25 and 250 kg',
      });
    }
  });

export type IdentityValues = z.infer<typeof identitySchema>;
export type IncomeValues = z.infer<typeof incomeSchema>;
export type LoanValues = z.infer<typeof loanSchema>;
export type CoverValues = z.infer<typeof coverSchema>;

export function coverFromProfile(p: RawProfile): CoverValues {
  return {
    coverOptIn: p.coverOptIn,
    heightCm: p.health?.heightCm,
    weightKg: p.health?.weightKg,
    smoker: p.health?.smoker ?? false,
    conditions: p.health?.conditions ?? [],
    hospitalized2y: p.health?.hospitalized2y ?? false,
  };
}

export function buildProfile(
  identity: IdentityValues,
  income: IncomeValues,
  loan: LoanValues,
  cover: CoverValues,
): RawProfile {
  const health = cover.coverOptIn
    ? healthAnswersSchema.parse({
        heightCm: cover.heightCm,
        weightKg: cover.weightKg,
        smoker: cover.smoker,
        conditions: cover.conditions,
        hospitalized2y: cover.hospitalized2y,
      })
    : null;
  return rawProfileSchema.parse({
    ...identity,
    pan: identity.pan.trim().toUpperCase(),
    ...income,
    ...loan,
    coverOptIn: cover.coverOptIn,
    health,
  });
}
