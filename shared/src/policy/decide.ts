import { levelRank, maxLevel } from '../detectors/detectors';
import {
  FIELD_BY_ID,
  MODE_LABELS,
  type FieldId,
  type HandlingKind,
  type Mode,
  type SensitivityLevel,
} from '../fields';
import { COMPUTATION_BY_ID, type Computation, type ComputationId } from './registry';

export const PLACEMENTS = [
  'LOCAL',
  'REMOTE_TRANSFORMED',
  'PRIVATE_LOOKUP',
  'DEFERRED',
  'REMOTE_RAW',
  'BLOCKED',
] as const;
export type Placement = (typeof PLACEMENTS)[number];

export interface PlannedTransform {
  field: string;
  handling: HandlingKind | 'RANDOMIZED_RESPONSE' | 'OMITTED';
  to: string | null;
  note: string;
}

export interface DecisionContext {
  mode: Mode;
  classifications?: Partial<Record<string, { level: SensitivityLevel }>>;
  online: boolean;
  device: { lowEnd: boolean };
}

export interface Decision {
  computationId: string;
  placement: Placement;
  transforms: PlannedTransform[];
  reason: string;
}

const REDUCING: HandlingKind[] = ['DERIVED', 'PRIVATE_LOOKUP', 'REDACTED'];
const NOT_ALLOWED: HandlingKind[] = ['STAYS_LOCAL', 'NOT_SENT'];

function rawLevel(field: FieldId, ctx: DecisionContext): SensitivityLevel {
  const declared = FIELD_BY_ID[field].level;
  const live = ctx.classifications?.[field]?.level;
  return live ? maxLevel([declared, live]) : declared;
}

function inputLevels(c: Computation, ctx: DecisionContext) {
  const mode = ctx.mode === 'TRADITIONAL' ? 'BALANCED' : ctx.mode;
  const raw = [...c.fields.map((f) => rawLevel(f, ctx)), ...c.derived.map((d) => d.level)];
  const transformed = [
    ...c.fields.map((f) =>
      REDUCING.includes(FIELD_BY_ID[f].handling[mode].kind) ? 'LOW' : rawLevel(f, ctx),
    ),
    ...c.derived.map((d) => d.transformedLevel),
  ] as SensitivityLevel[];
  return { raw, transformed };
}

const atMost = (levels: SensitivityLevel[], cap: SensitivityLevel) =>
  levels.every((l) => levelRank(l) <= levelRank(cap));

function decision(
  c: Computation,
  placement: Placement,
  reason: string,
  transforms: PlannedTransform[] = [],
): Decision {
  return { computationId: c.id, placement, transforms, reason };
}

export function decide(computation: ComputationId | Computation, ctx: DecisionContext): Decision {
  const c = typeof computation === 'string' ? COMPUTATION_BY_ID[computation] : computation;

  if (ctx.mode === 'TRADITIONAL') {
    return decision(c, 'REMOTE_RAW', 'Baseline mode sends raw inputs.');
  }
  const mode = ctx.mode;

  const omitted: PlannedTransform[] = [];
  const blocked: string[] = [];
  for (const s of c.sends) {
    const h = FIELD_BY_ID[s.field].handling[mode];
    if (!NOT_ALLOWED.includes(h.kind)) continue;
    if (s.optional) {
      omitted.push({ field: s.field, handling: 'OMITTED', to: null, note: h.note });
    } else {
      blocked.push(FIELD_BY_ID[s.field].label);
    }
  }
  if (blocked.length) {
    return decision(
      c,
      'BLOCKED',
      `${blocked.join(', ')} may not leave this browser in ${MODE_LABELS[mode]} mode.`,
    );
  }

  if (c.needsServerData && !ctx.online) {
    return decision(c, 'DEFERRED', 'Offline; queued with transformed data only.');
  }

  const levels = inputLevels(c, ctx);
  if (c.heavy && ctx.device.lowEnd && ctx.online && atMost(levels.transformed, 'LOW')) {
    const transforms = c.derived
      .filter((d) => d.sendsAs && d.level !== d.transformedLevel)
      .map((d) => ({
        field: d.id,
        handling: 'DERIVED' as const,
        to: d.sendsAs ?? null,
        note: 'Sent as a band; the result is approximate',
      }));
    return decision(
      c,
      'REMOTE_TRANSFORMED',
      "Low-end device and the inputs aren't sensitive once banded, so the server does it.",
      transforms,
    );
  }
  if (c.heavy && ctx.device.lowEnd && levels.raw.includes('HIGH')) {
    return decision(
      c,
      'LOCAL',
      'Low-end device, but the inputs are High sensitivity, so it stays here and runs in chunks.',
    );
  }

  if (!c.needsServerData) {
    return decision(c, 'LOCAL', 'Everything needed is already in this browser.');
  }

  if (c.exactMatch) {
    return decision(
      c,
      'PRIVATE_LOOKUP',
      'Exact match on an identifier; only a 3-character hash prefix is sent.',
      c.fields.map((f) => ({
        field: f,
        handling: 'PRIVATE_LOOKUP',
        to: 'prefix',
        note: FIELD_BY_ID[f].handling[mode].note,
      })),
    );
  }

  if (!atMost(levels.raw, 'LOW')) {
    const transforms: PlannedTransform[] = [
      ...c.sends
        .filter((s) => !NOT_ALLOWED.includes(FIELD_BY_ID[s.field].handling[mode].kind))
        .map((s) => {
          const h = FIELD_BY_ID[s.field].handling[mode];
          return { field: s.field, handling: h.kind, to: h.sends, note: h.note };
        }),
      ...omitted,
      ...(c.randomized ?? []).map((r) => ({
        field: r.field,
        handling: 'RANDOMIZED_RESPONSE' as const,
        to: r.to,
        note: r.note,
      })),
    ];
    return decision(
      c,
      'REMOTE_TRANSFORMED',
      'Server rules are needed; sending bands, not values.',
      transforms,
    );
  }

  return decision(c, 'REMOTE_TRANSFORMED', 'Nothing sensitive is involved, so it is sent as is.');
}
