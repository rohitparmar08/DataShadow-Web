import {
  analyzeStatementCsv,
  buildQuoteRequest,
  computeOfferFromRule,
  computeTraditionalOffer,
  defaultRateCard,
  deriveExact,
  PERSONAS,
  quoteFor,
  ruleFromQuote,
} from '@datashadow/shared';
import { describe, expect, it } from 'vitest';
import { defaultAdjustments } from './services/adjustments';

const card = defaultRateCard();
const adjustments = defaultAdjustments();

describe('parity: banded quote + exact local values = Traditional', () => {
  for (const persona of PERSONAS) {
    it(persona.name, () => {
      const p = persona.profile;
      const traditional = computeTraditionalOffer(p, persona.statementCsv, card, adjustments);
      const exact = deriveExact(p, analyzeStatementCsv(persona.statementCsv, p.employmentType));
      const loan = {
        loanAmount: p.loanAmount,
        tenureMonths: p.tenureMonths,
        coverOptIn: p.coverOptIn,
      };

      const balanced = buildQuoteRequest(exact, 'BALANCED', card.version)!;
      const offer = computeOfferFromRule(
        ruleFromQuote(quoteFor(card, adjustments, balanced)),
        exact,
        loan,
      );
      expect(offer).toEqual(traditional.offer);

      const strict = buildQuoteRequest(exact, 'STRICT', card.version)!;
      const strictOffer = computeOfferFromRule(
        ruleFromQuote(quoteFor(card, adjustments, strict)),
        exact,
        loan,
      );
      expect(strictOffer.annualRatePct).toBeGreaterThanOrEqual(offer.annualRatePct);
      expect(strictOffer.eligibleAmount).toBeLessThanOrEqual(offer.eligibleAmount);
    });
  }
});
