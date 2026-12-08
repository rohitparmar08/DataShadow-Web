// a made-up PAN, never the user's own, tucked into a nested field so the server guard has to find it
export const GUARD_TEST_PAN = 'ABCPE1234F';

export function buildGuardTestBody() {
  return {
    mode: 'BALANCED',
    ageBand: 'AGE_31_35',
    incomeBand: 'INC_75K_1L',
    emiRatioBand: 'EMI_10_20',
    regionCode: 'KA',
    employmentType: 'SALARIED',
    tenureMonths: 36,
    purpose: 'OTHER',
    repaymentFlag: 'clean',
    coverOptIn: false,
    rateCardVersion: 1,
    applicant: { documents: [{ kind: 'id', number: GUARD_TEST_PAN }] },
  };
}
