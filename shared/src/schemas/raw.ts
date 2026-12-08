import { z } from 'zod';
import {
  isValidAadhaar,
  isValidEmail,
  isValidMobile,
  isValidPan,
  isValidPin,
} from '../detectors/validators';
import { CONDITIONS, EMPLOYMENT_TYPES, PURPOSES, TENURES } from '../fields';

export const healthAnswersSchema = z
  .object({
    heightCm: z.number().min(100).max(250),
    weightKg: z.number().min(25).max(250),
    smoker: z.boolean(),
    conditions: z.array(z.enum(CONDITIONS)).max(CONDITIONS.length),
    hospitalized2y: z.boolean(),
  })
  .strict();

export const tenureSchema = z.union(
  TENURES.map((t) => z.literal(t)) as [
    z.ZodLiteral<12>,
    z.ZodLiteral<24>,
    z.ZodLiteral<36>,
    z.ZodLiteral<48>,
    z.ZodLiteral<60>,
  ],
);

export const rawProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    pan: z.string().refine(isValidPan, 'Enter a valid PAN'),
    aadhaar: z.string().refine(isValidAadhaar, 'Enter a valid Aadhaar number'),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date picker'),
    phone: z.string().refine(isValidMobile, 'Enter a valid mobile number'),
    email: z.string().refine(isValidEmail, 'Enter a valid email'),
    pincode: z.string().refine(isValidPin, 'Enter a 6-digit PIN code'),
    employmentType: z.enum(EMPLOYMENT_TYPES),
    monthlyIncome: z.number().int().min(0).max(100_000_000),
    existingEmi: z.number().int().min(0).max(100_000_000),
    notes: z.string().max(500),
    loanAmount: z.number().int().min(50_000).max(2_500_000),
    tenureMonths: tenureSchema,
    purpose: z.enum(PURPOSES),
    coverOptIn: z.boolean(),
    health: healthAnswersSchema.nullable(),
  })
  .strict();

export type RawProfile = z.infer<typeof rawProfileSchema>;
export type HealthAnswersInput = z.infer<typeof healthAnswersSchema>;
