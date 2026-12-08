import {
  CATEGORY_LABELS,
  FIELDS,
  MODE_LABELS,
  type FieldClassification,
  type FieldDef,
  type FieldId,
  type HandlingKind,
  type Mode,
  type SensitivityCategory,
  type SensitivityLevel,
} from '@datashadow/shared';
import { countRawSensitive } from '../../lib/rawCount';
import type { DecisionRecord, RunInfo } from '../../stores/decisions';
import type { RequestRecord } from '../../stores/requestLog';

export const RETENTION_LOCAL = 'Encrypted on this device, deleted after 7 days or on Wipe';
const RETENTION_RAW = 'Stored raw on the server (baseline)';

export interface ReportFieldRow {
  id: FieldId;
  field: string;
  category: SensitivityCategory;
  categoryLabel: string;
  level: SensitivityLevel;
  purpose: string;
  handling: HandlingKind | 'RAW';
  processed: string;
  transform: string;
  sentAs: string;
  retention: string;
  collected: boolean;
}

export interface Principle {
  name: string;
  met: boolean;
  evidence: string;
}

export interface PrivacyReport {
  generatedAt: string;
  mode: Mode;
  modeLabel: string;
  hasRun: boolean;
  reference: string | null;
  summary: {
    fieldsCollected: number;
    neverLeftBrowser: number;
    sensitiveCollected: number;
    rawSensitiveSent: number;
    bytesDataShadow: number;
    bytesTraditional: number;
    computationsLocal: number;
    computationsRemote: number;
    computationsDeferred: number;
  };
  fields: ReportFieldRow[];
  principles: Principle[];
}

export interface ReportInput {
  mode: Mode;
  classifications: Partial<Record<FieldId, FieldClassification>>;
  run: RunInfo | null;
  decisions: readonly DecisionRecord[];
  requests: readonly RequestRecord[];
  reference: string | null;
  now?: Date;
}

const PROCESSED: Record<HandlingKind, string> = {
  STAYS_LOCAL: 'In the browser',
  DERIVED: 'In the browser, then a band goes to the server',
  PRIVATE_LOOKUP: 'In the browser, with a private lookup',
  NOT_SENT: 'Not used for the pre-check',
  SENT: 'On the server',
  REDACTED: 'Redacted in the browser, then sent',
};

const TRANSFORM: Record<HandlingKind, string> = {
  STAYS_LOCAL: 'None, stays local',
  DERIVED: 'Band or tier',
  PRIVATE_LOOKUP: 'Hash prefix and random token',
  NOT_SENT: 'Not sent',
  SENT: 'None, not sensitive',
  REDACTED: 'Personal data removed',
};

const isSensitive = (level: SensitivityLevel) => level === 'HIGH' || level === 'MEDIUM';
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function levelOf(f: FieldDef, c: FieldClassification | undefined): SensitivityLevel {
  return c?.level ?? f.level;
}

function fieldRow(f: FieldDef, mode: Mode, c: FieldClassification | undefined): ReportFieldRow {
  const level = levelOf(f, c);
  const base = {
    id: f.id,
    field: f.label,
    category: f.category,
    categoryLabel: CATEGORY_LABELS[f.category],
    level,
    purpose: f.purpose,
    collected: c ? c.hasValue : false,
  };
  if (mode === 'TRADITIONAL') {
    return {
      ...base,
      handling: 'RAW',
      processed: 'On the server',
      transform: 'None',
      sentAs: 'Raw value',
      retention: RETENTION_RAW,
    };
  }
  const h = f.handling[mode];
  return {
    ...base,
    handling: h.kind,
    processed: PROCESSED[h.kind],
    transform: TRANSFORM[h.kind],
    sentAs: h.sends ?? 'Nothing',
    retention: RETENTION_LOCAL,
  };
}

export function buildReport(input: ReportInput): PrivacyReport {
  const { mode, classifications, run, decisions, requests } = input;
  const fields = FIELDS.map((f) => fieldRow(f, mode, classifications[f.id]));
  const collected = fields.filter((r) => r.collected);
  const anyCollected = collected.length > 0;
  const scope = anyCollected ? collected : fields;
  const traditional = mode === 'TRADITIONAL';

  const neverLeft = scope.filter(
    (r) => r.handling === 'STAYS_LOCAL' || r.handling === 'NOT_SENT',
  ).length;
  const sensitive = scope.filter((r) => isSensitive(r.level));
  const derived = new Set(sensitive.filter((r) => r.handling === 'DERIVED').map((r) => r.sentAs));
  const lookups = sensitive.filter((r) => r.handling === 'PRIVATE_LOOKUP').length;

  const hasRun = run !== null && run.mode === mode;
  const rawSent = countRawSensitive(requests, mode);
  const local = decisions.filter((d) => d.placement === 'LOCAL').length;
  const deferred = decisions.filter((d) => d.placement === 'DEFERRED').length;
  const remote = decisions.filter((d) =>
    ['REMOTE_TRANSFORMED', 'PRIVATE_LOOKUP', 'REMOTE_RAW'].includes(d.placement),
  ).length;
  const bytesDataShadow = traditional ? 0 : decisions.reduce((s, d) => s + d.bytesSent, 0);
  const bytesTraditional = run?.traditionalBytes ?? 0;
  const guardRejections = requests.filter((r) => r.status === 422).length;
  const blockedInBrowser = requests.filter((r) => r.blocked).length;

  const instead = [
    plural(derived.size, 'band or tier', 'bands or tiers'),
    lookups
      ? `${plural(lookups, 'token')} and ${plural(lookups, 'hash prefix', 'hash prefixes')}`
      : null,
  ]
    .filter(Boolean)
    .join(', ');

  const principles: Principle[] = [
    {
      name: 'Purpose limitation',
      met: !traditional,
      evidence: traditional
        ? 'Every field is sent to the server whatever it is needed for.'
        : `Each of the ${fields.length} fields has one stated purpose; contact details are not sent because a pre-check does not need them.`,
    },
    {
      name: 'Data minimisation',
      met: rawSent === 0 && !traditional,
      evidence: traditional
        ? `${plural(rawSent, 'raw sensitive value')} sent in this baseline run.`
        : `${rawSent} of ${sensitive.length} sensitive values sent raw; ${instead} sent instead.`,
    },
    {
      name: 'Storage limitation',
      met: !traditional,
      evidence: traditional
        ? 'The baseline keeps the raw profile on the server.'
        : 'Raw values rest only in the encrypted vault on this device and are deleted after 7 days or on Wipe; the server keeps bands and a token.',
    },
    {
      name: 'Security safeguards',
      met: true,
      evidence: `AES-GCM vault with a non-extractable key; outgoing PII scan in the browser (${plural(blockedInBrowser, 'request')} stopped) and a server PII guard (${plural(guardRejections, 'request')} rejected).`,
    },
    {
      name: 'Transparency',
      met: !hasRun || decisions.length > 0,
      evidence: `${plural(decisions.length, 'placement decision')} recorded with a reason; ${plural(requests.length, 'request')} visible in the Payloads tab.`,
    },
    {
      name: 'Accountability',
      met: true,
      evidence: input.reference
        ? `Server View shows exactly what the server holds for ${input.reference}.`
        : 'Server View shows exactly what the server holds for each reference sent from this session.',
    },
  ];

  return {
    generatedAt: (input.now ?? new Date()).toISOString(),
    mode,
    modeLabel: MODE_LABELS[mode],
    hasRun,
    reference: input.reference,
    summary: {
      fieldsCollected: scope.length,
      neverLeftBrowser: neverLeft,
      sensitiveCollected: sensitive.length,
      rawSensitiveSent: rawSent,
      bytesDataShadow,
      bytesTraditional,
      computationsLocal: local,
      computationsRemote: remote,
      computationsDeferred: deferred,
    },
    fields,
    principles,
  };
}
