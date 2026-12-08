import {
  statesInZone,
  ZONE_CODES,
  ZONES,
  STATES,
  type QuoteAdjustment,
  type StateCode,
} from '@datashadow/shared';

// server-only pricing; these never ship in the public rate card
const REGION_DELTAS: Partial<Record<StateCode, number>> = {
  KA: -10,
  TN: -10,
  TG: -10,
  GJ: -10,
  DL: -15,
  MH: 15,
  UP: 20,
  WB: 20,
  BR: 25,
};

function regionAdjustments(): QuoteAdjustment[] {
  return Object.entries(REGION_DELTAS).map(([code, bps]) => ({
    kind: 'REGION',
    key: code,
    rateDeltaBps: bps,
    multiplierDelta: null,
    label: `${STATES[code as StateCode]} servicing cost`,
  }));
}

// a zone stands in for any of its states, so it carries the highest state delta
function zoneAdjustments(): QuoteAdjustment[] {
  return ZONE_CODES.map((zone) => ({
    kind: 'ZONE',
    key: zone,
    rateDeltaBps: Math.max(0, ...statesInZone(zone).map((s) => REGION_DELTAS[s] ?? 0)),
    multiplierDelta: null,
    label: `${ZONES[zone]} zone servicing cost`,
  }));
}

export function defaultAdjustments(): QuoteAdjustment[] {
  return [
    ...regionAdjustments(),
    ...zoneAdjustments(),
    {
      kind: 'PURPOSE',
      key: 'EDUCATION',
      rateDeltaBps: -50,
      multiplierDelta: null,
      label: 'Education loan',
    },
    {
      kind: 'PURPOSE',
      key: 'MEDICAL',
      rateDeltaBps: -25,
      multiplierDelta: null,
      label: 'Medical need',
    },
    { kind: 'PURPOSE', key: 'WEDDING', rateDeltaBps: 25, multiplierDelta: null, label: 'Wedding' },
    { kind: 'PURPOSE', key: 'TRAVEL', rateDeltaBps: 50, multiplierDelta: null, label: 'Travel' },
    {
      kind: 'REPAYMENT',
      key: 'minor',
      rateDeltaBps: 75,
      multiplierDelta: null,
      label: 'A few recent bounces',
    },
    {
      kind: 'REPAYMENT',
      key: 'major',
      rateDeltaBps: 200,
      multiplierDelta: -2,
      label: 'Repeated bounces',
    },
    {
      kind: 'PROMO',
      key: 'SALARIED',
      rateDeltaBps: -25,
      multiplierDelta: null,
      label: 'Current salaried offer',
    },
  ];
}
