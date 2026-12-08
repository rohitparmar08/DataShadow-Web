import { describe, expect, it } from 'vitest';
import { scanObject } from './detectors/detectors';
import { TENURES } from './fields';
import {
  buildApplicationSubmit,
  buildQuoteRequest,
  buildSignalRequest,
  buildTenureCompareRequest,
  quoteFor,
  ruleFromQuote,
} from './payloads';
import { PERSONAS } from './personas';
import { computeOfferFromRule, deriveExact } from './pipeline';
import { defaultRateCard } from './rates';
import {
  applicationSubmitSchema,
  blocklistRangeRequestSchema,
  quoteRequestSchema,
  signalRequestSchema,
  tenureCompareRequestSchema,
} from './schemas/ds';
import { analyzeStatementCsv } from './statement';
import { hashPrefix, randomId, tokenize } from './transforms';

const card = defaultRateCard();

function containsNumber(json: string, n: number): boolean {
  return new RegExp(`(?<![\\w.])${n}(?![\\w.])`).test(json);
}

describe('privacy invariant: DataShadow payloads carry no raw sensitive values', () => {
  for (const persona of PERSONAS) {
    for (const mode of ['BALANCED', 'STRICT'] as const) {
      it(`${persona.name} in ${mode}`, async () => {
        const p = persona.profile;
        const analysis = analyzeStatementCsv(persona.statementCsv, p.employmentType);
        const exact = deriveExact(p, analysis);

        const quote = buildQuoteRequest(exact, mode, card.version);
        expect(quote).not.toBeNull();
        const rule = ruleFromQuote(quoteFor(card, [], quote!));
        const offer = computeOfferFromRule(rule, exact, {
          loanAmount: p.loanAmount,
          tenureMonths: p.tenureMonths,
          coverOptIn: p.coverOptIn,
        });
        const prefix = await hashPrefix(p.pan);
        const payloads: [unknown, { safeParse: (v: unknown) => { success: boolean } }][] = [
          [quote, quoteRequestSchema],
          [{ prefix: prefix.value }, blocklistRangeRequestSchema],
          [
            buildApplicationSubmit({
              quote: quote!,
              panToken: tokenize().value,
              blocklistStatus: 'CLEAR',
              loanAmount: p.loanAmount,
              notes: `${p.notes} Call ${p.phone} or ${p.email}, PAN ${p.pan}.`,
              offer,
              idempotencyKey: randomId(),
            }),
            applicationSubmitSchema,
          ],
          [
            buildTenureCompareRequest(offer.eligibleAmount, offer.annualRatePct, TENURES),
            tenureCompareRequestSchema,
          ],
          [buildSignalRequest(exact, p.health?.smoker ?? null), signalRequestSchema],
        ];

        const exactNumbers = [
          p.monthlyIncome,
          p.existingEmi,
          exact.eligibilityIncome,
          exact.existingEmi,
          p.loanAmount,
          offer.eligibleAmount,
          offer.emi,
          Number(p.pincode),
        ];
        const exactStrings = [
          p.pan,
          p.phone,
          p.email,
          p.aadhaar,
          p.aadhaar.replace(/\s/g, ''),
          p.fullName,
          p.dob,
          p.pincode,
        ];

        for (const [payload, schema] of payloads) {
          expect(payload).not.toBeNull();
          expect(scanObject(payload)).toEqual([]);
          expect(schema.safeParse(payload).success).toBe(true);
          const json = JSON.stringify(payload);
          for (const n of exactNumbers) expect(containsNumber(json, n), String(n)).toBe(false);
          for (const s of exactStrings) expect(json.includes(s), s).toBe(false);
        }

        const submit = payloads[2]![0] as Record<string, unknown>;
        if (mode === 'STRICT') {
          expect(submit).not.toHaveProperty('notesRedacted');
          expect(quote).toHaveProperty('zone');
          expect(quote).not.toHaveProperty('regionCode');
        } else {
          expect(String(submit.notesRedacted)).toContain('[PHONE]');
        }
      });
    }
  }
});
