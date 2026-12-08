import {
  DETECTOR_BY_TYPE,
  levelRank,
  maxLevel,
  scanValue,
  type DetectorType,
  type Span,
} from '../detectors/detectors';
import type {
  FieldDef,
  FieldId,
  InputKind,
  SensitivityCategory,
  SensitivityLevel,
} from '../fields';

export interface FieldDescriptor {
  name: string;
  label?: string;
  autocomplete?: string;
  inputType?: InputKind | string;
  value?: unknown;
}

export type SignalSource = 'name' | 'label' | 'autocomplete' | 'value' | 'registry';

export interface Signal {
  source: SignalSource;
  category: SensitivityCategory;
  level: SensitivityLevel;
  detail: string;
}

export interface Classification {
  category: SensitivityCategory;
  level: SensitivityLevel;
  confidence: number;
  signals: Signal[];
  reason: string;
}

type Keyword = [string, SensitivityCategory, SensitivityLevel];

const KEYWORDS: Keyword[] = [
  ['pan', 'IDENTITY', 'HIGH'],
  ['aadhaar', 'IDENTITY', 'HIGH'],
  ['aadhar', 'IDENTITY', 'HIGH'],
  ['uid', 'IDENTITY', 'HIGH'],
  ['passport', 'IDENTITY', 'HIGH'],
  ['voter', 'IDENTITY', 'HIGH'],
  ['dob', 'IDENTITY', 'MEDIUM'],
  ['birth', 'IDENTITY', 'MEDIUM'],
  ['name', 'IDENTITY', 'MEDIUM'],
  ['income', 'FINANCIAL', 'HIGH'],
  ['salary', 'FINANCIAL', 'HIGH'],
  ['ctc', 'FINANCIAL', 'HIGH'],
  ['emi', 'FINANCIAL', 'HIGH'],
  ['loan', 'FINANCIAL', 'MEDIUM'],
  ['amount', 'FINANCIAL', 'MEDIUM'],
  ['account', 'FINANCIAL', 'HIGH'],
  ['acct', 'FINANCIAL', 'HIGH'],
  ['ifsc', 'FINANCIAL', 'HIGH'],
  ['statement', 'FINANCIAL', 'HIGH'],
  ['balance', 'FINANCIAL', 'HIGH'],
  ['card', 'FINANCIAL', 'HIGH'],
  ['upi', 'FINANCIAL', 'HIGH'],
  ['credit', 'FINANCIAL', 'HIGH'],
  ['height', 'HEALTH', 'HIGH'],
  ['weight', 'HEALTH', 'HIGH'],
  ['bmi', 'HEALTH', 'HIGH'],
  ['smoker', 'HEALTH', 'HIGH'],
  ['smoke', 'HEALTH', 'HIGH'],
  ['tobacco', 'HEALTH', 'HIGH'],
  ['disease', 'HEALTH', 'HIGH'],
  ['condition', 'HEALTH', 'HIGH'],
  ['conditions', 'HEALTH', 'HIGH'],
  ['medical', 'HEALTH', 'HIGH'],
  ['diagnosis', 'HEALTH', 'HIGH'],
  ['hospital', 'HEALTH', 'HIGH'],
  ['hospitalized', 'HEALTH', 'HIGH'],
  ['hospitalised', 'HEALTH', 'HIGH'],
  ['medication', 'HEALTH', 'HIGH'],
  ['allergy', 'HEALTH', 'HIGH'],
  ['blood', 'HEALTH', 'HIGH'],
  ['phone', 'CONTACT', 'MEDIUM'],
  ['mobile', 'CONTACT', 'MEDIUM'],
  ['email', 'CONTACT', 'MEDIUM'],
  ['whatsapp', 'CONTACT', 'MEDIUM'],
  ['contact', 'CONTACT', 'MEDIUM'],
  ['pincode', 'LOCATION', 'LOW'],
  ['pin', 'LOCATION', 'LOW'],
  ['zip', 'LOCATION', 'LOW'],
  ['postal', 'LOCATION', 'LOW'],
  ['address', 'LOCATION', 'MEDIUM'],
  ['city', 'LOCATION', 'LOW'],
  ['state', 'LOCATION', 'LOW'],
  ['latitude', 'LOCATION', 'MEDIUM'],
  ['longitude', 'LOCATION', 'MEDIUM'],
  ['tenure', 'NONE', 'NONE'],
  ['purpose', 'NONE', 'NONE'],
  ['consent', 'NONE', 'NONE'],
  ['terms', 'NONE', 'NONE'],
];

const KEYWORD_MAP = new Map(KEYWORDS.map((k) => [k[0], k]));

const AUTOCOMPLETE: [RegExp, SensitivityCategory, SensitivityLevel, string][] = [
  [/^bday/, 'IDENTITY', 'MEDIUM', 'date of birth'],
  [/^tel/, 'CONTACT', 'MEDIUM', 'phone number'],
  [/^email$/, 'CONTACT', 'MEDIUM', 'email'],
  [/^postal-code$/, 'LOCATION', 'LOW', 'postal code'],
  [/^(name|given-name|family-name|additional-name)$/, 'IDENTITY', 'MEDIUM', 'a person’s name'],
  [/^cc-number$/, 'FINANCIAL', 'HIGH', 'card number'],
  [/^(street-address|address-line\d)$/, 'LOCATION', 'MEDIUM', 'street address'],
];

export function splitWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[\s_\-./]+/)
    .map((t) => t.toLowerCase())
    .filter(Boolean);
}

function keywordSignals(text: string | undefined, source: 'name' | 'label'): Signal[] {
  if (!text) return [];
  const signals: Signal[] = [];
  for (const token of new Set(splitWords(text))) {
    const kw = KEYWORD_MAP.get(token);
    if (kw) signals.push({ source, category: kw[1], level: kw[2], detail: kw[0] });
  }
  return signals;
}

function autocompleteSignal(token: string | undefined): Signal[] {
  if (!token) return [];
  const t = token.trim().toLowerCase().split(/\s+/).pop() ?? '';
  for (const [re, category, level, detail] of AUTOCOMPLETE) {
    if (re.test(t)) return [{ source: 'autocomplete', category, level, detail }];
  }
  return [];
}

function valueSignals(value: unknown, hint: string): { signals: Signal[]; spans: Span[] } {
  const text = Array.isArray(value) ? value.join(', ') : value;
  const spans = scanValue(text, hint);
  const types = [...new Set(spans.map((s) => s.type))];
  return {
    spans,
    signals: types.map((type) => {
      const d = DETECTOR_BY_TYPE[type];
      return { source: 'value' as const, category: d.category, level: d.level, detail: type };
    }),
  };
}

const SOURCE_WEIGHT: Record<SignalSource, number> = {
  value: 3,
  registry: 2.5,
  autocomplete: 2,
  label: 1,
  name: 1,
};

function strongest(signals: Signal[]): Signal | null {
  let best: Signal | null = null;
  for (const s of signals) {
    if (
      !best ||
      levelRank(s.level) > levelRank(best.level) ||
      (levelRank(s.level) === levelRank(best.level) &&
        SOURCE_WEIGHT[s.source] > SOURCE_WEIGHT[best.source])
    ) {
      best = s;
    }
  }
  return best;
}

const DETECTOR_PHRASE: Record<DetectorType, string> = {
  PAN: 'PAN format',
  AADHAAR: 'an Aadhaar number (checksum passes)',
  PHONE: 'an Indian mobile number',
  EMAIL: 'an email address',
  IFSC: 'an IFSC code',
  CARD: 'a card number (Luhn passes)',
  BANK_ACCOUNT: 'a bank account number',
  PINCODE: 'a PIN code',
  DOB: 'a date of birth',
};

function reasonFor(signal: Signal | null): string {
  if (!signal) return 'No sensitive signals found';
  switch (signal.source) {
    case 'value':
      return `Value matches ${DETECTOR_PHRASE[signal.detail as DetectorType] ?? signal.detail}`;
    case 'name':
      return `Field name mentions ${signal.detail}`;
    case 'label':
      return `Label mentions ${signal.detail}`;
    case 'autocomplete':
      return `Autocomplete marks it as ${signal.detail}`;
    case 'registry':
      return signal.detail;
  }
}

function confidenceFor(winner: Signal | null, signals: Signal[]): number {
  if (!winner) return 0.5;
  const base = winner.source === 'value' ? 0.85 : winner.source === 'autocomplete' ? 0.75 : 0.6;
  const agree = signals.filter((s) => s !== winner && s.category === winner.category).length;
  const disagree = signals.filter(
    (s) => s.category !== winner.category && s.category !== 'NONE',
  ).length;
  const c = base + agree * 0.1 - disagree * 0.1;
  return Math.round(Math.min(0.99, Math.max(0.3, c)) * 100) / 100;
}

export interface DetailedClassification extends Classification {
  spans: Span[];
}

export function classifyFieldDetailed(
  descriptor: FieldDescriptor,
  extra: Signal[] = [],
): DetailedClassification {
  const hint = [descriptor.name, descriptor.label].filter(Boolean).join(' ');
  const scanned =
    descriptor.inputType === 'file'
      ? { signals: [], spans: [] }
      : valueSignals(descriptor.value, hint);
  const signals = [
    ...extra,
    ...keywordSignals(descriptor.name, 'name'),
    ...keywordSignals(descriptor.label, 'label'),
    ...autocompleteSignal(descriptor.autocomplete),
    ...scanned.signals,
  ];
  const meaningful = signals.filter((s) => s.category !== 'NONE' || s.source !== 'value');
  const winner = strongest(meaningful);
  return {
    category: winner?.category ?? 'NONE',
    level: winner?.level ?? 'NONE',
    confidence: confidenceFor(winner, meaningful),
    signals: meaningful,
    reason: reasonFor(winner),
    spans: scanned.spans,
  };
}

export function classifyField(descriptor: FieldDescriptor): Classification {
  const { spans: _spans, ...rest } = classifyFieldDetailed(descriptor);
  return rest;
}

export interface FieldClassification extends DetailedClassification {
  fieldId: FieldId;
  declared: { category: SensitivityCategory; level: SensitivityLevel };
  hasValue: boolean;
}

function hasValue(v: unknown): boolean {
  if (v === undefined || v === null || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

function classifyFreeText(field: FieldDef, value: unknown): FieldClassification {
  const text = typeof value === 'string' ? value : '';
  const spans = scanValue(text);
  const types = [...new Set(spans.map((s) => s.type))];
  const signals: Signal[] = types.map((t) => ({
    source: 'value',
    category: DETECTOR_BY_TYPE[t].category,
    level: DETECTOR_BY_TYPE[t].level,
    detail: t,
  }));
  const winner = strongest(signals);
  const level = maxLevel(signals.map((s) => s.level));
  return {
    fieldId: field.id,
    declared: { category: field.category, level: field.level },
    hasValue: hasValue(text),
    category: winner?.category ?? 'NONE',
    level,
    confidence: winner ? confidenceFor(winner, signals) : 0.9,
    signals,
    reason: winner
      ? `Text contains ${types.map((t) => DETECTOR_BY_TYPE[t].label).join(', ')}`
      : 'No personal data found in the text',
    spans,
  };
}

// registry fields start from their declared sensitivity; detection can only raise it
export function classifyForm(
  registry: readonly FieldDef[],
  values: Partial<Record<FieldId, unknown>>,
): Record<FieldId, FieldClassification> {
  const out = {} as Record<FieldId, FieldClassification>;
  for (const field of registry) {
    const value = values[field.id];
    if (field.liveScan) {
      out[field.id] = classifyFreeText(field, value);
      continue;
    }
    const declared: Signal = {
      source: 'registry',
      category: field.category,
      level: field.level,
      detail: `Declared as ${field.category.toLowerCase()} data (${field.purpose.toLowerCase()})`,
    };
    const result = classifyFieldDetailed(
      {
        name: field.name,
        label: field.label,
        autocomplete: field.autocomplete,
        inputType: field.inputType,
        value: typeof value === 'boolean' ? undefined : value,
      },
      [declared],
    );
    // the registry already covers names and labels, so only what the value contains can raise it
    const fromValue = strongest(result.signals.filter((s) => s.source === 'value'));
    const raised = fromValue !== null && levelRank(fromValue.level) > levelRank(field.level);
    const winner = raised ? fromValue : null;
    out[field.id] = {
      ...result,
      fieldId: field.id,
      declared: { category: field.category, level: field.level },
      hasValue: hasValue(value),
      category: winner ? winner.category : field.category,
      level: winner ? winner.level : field.level,
      reason: winner
        ? reasonFor(winner)
        : result.category === field.category
          ? result.reason
          : reasonFor(declared),
    };
  }
  return out;
}
