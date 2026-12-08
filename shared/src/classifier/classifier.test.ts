import { describe, expect, it } from 'vitest';
import { FIELDS } from '../fields';
import { PERSONA_BY_ID } from '../personas';
import { classifyField, classifyForm, splitWords, type FieldDescriptor } from './classifier';

type Case = [string, FieldDescriptor, string, string];

const cases: Case[] = [
  ['remarks holding a PAN', { name: 'remarks', value: 'BQWPS4821K' }, 'IDENTITY', 'HIGH'],
  [
    'reference_no holding an Aadhaar',
    { name: 'reference_no', value: '482130675129' },
    'IDENTITY',
    'HIGH',
  ],
  ['mobile_no with +91', { name: 'mobile_no', value: '+91 90000 00001' }, 'CONTACT', 'MEDIUM'],
  [
    'unlabelled field with an email',
    { name: 'field_7', value: 'a@example.com' },
    'CONTACT',
    'MEDIUM',
  ],
  ['pincode', { name: 'pincode', value: '560034' }, 'LOCATION', 'LOW'],
  ['tenure', { name: 'tenure', value: '36' }, 'NONE', 'NONE'],
  ['ctc_lpa', { name: 'ctc_lpa', value: '18' }, 'FINANCIAL', 'HIGH'],
  ['blood_group', { name: 'blood_group', value: 'O+' }, 'HEALTH', 'HIGH'],
  ['pan_no', { name: 'pan_no', label: 'PAN Number' }, 'IDENTITY', 'HIGH'],
  ['aadhar spelling', { name: 'aadharNumber' }, 'IDENTITY', 'HIGH'],
  ['passport', { name: 'passportNo' }, 'IDENTITY', 'HIGH'],
  ['voter id', { name: 'voter-id' }, 'IDENTITY', 'HIGH'],
  ['dob name', { name: 'dob' }, 'IDENTITY', 'MEDIUM'],
  ['birth label', { name: 'f1', label: 'Date of birth' }, 'IDENTITY', 'MEDIUM'],
  ['full name', { name: 'fullName' }, 'IDENTITY', 'MEDIUM'],
  ['salary', { name: 'monthly_salary' }, 'FINANCIAL', 'HIGH'],
  ['loan amount', { name: 'loanAmount' }, 'FINANCIAL', 'MEDIUM'],
  ['ifsc', { name: 'ifsc_code', value: 'HDFC0001234' }, 'FINANCIAL', 'HIGH'],
  ['card by autocomplete', { name: 'x', autocomplete: 'cc-number' }, 'FINANCIAL', 'HIGH'],
  ['upi', { name: 'upi_id' }, 'FINANCIAL', 'HIGH'],
  ['smoker', { name: 'isSmoker' }, 'HEALTH', 'HIGH'],
  ['tobacco label', { name: 'q3', label: 'Tobacco use' }, 'HEALTH', 'HIGH'],
  ['diagnosis', { name: 'diagnosis' }, 'HEALTH', 'HIGH'],
  ['medication', { name: 'current_medication' }, 'HEALTH', 'HIGH'],
  ['whatsapp', { name: 'whatsappNumber' }, 'CONTACT', 'MEDIUM'],
  ['bday autocomplete', { name: 'when', autocomplete: 'bday' }, 'IDENTITY', 'MEDIUM'],
  ['tel autocomplete', { name: 'reach', autocomplete: 'tel-national' }, 'CONTACT', 'MEDIUM'],
  ['street address', { name: 'line1', autocomplete: 'street-address' }, 'LOCATION', 'MEDIUM'],
  ['city', { name: 'city' }, 'LOCATION', 'LOW'],
  ['consent', { name: 'consent', value: 'true' }, 'NONE', 'NONE'],
  ['purpose', { name: 'purpose', value: 'TRAVEL' }, 'NONE', 'NONE'],
  ['clean free text', { name: 'comments', value: 'Please call after 6' }, 'NONE', 'NONE'],
  [
    'account number in an account field',
    { name: 'bank_account_no', value: '50100123456' },
    'FINANCIAL',
    'HIGH',
  ],
  [
    'card number in a notes field',
    { name: 'notes', value: '4111 1111 1111 1111' },
    'FINANCIAL',
    'HIGH',
  ],
];

describe('classifyField', () => {
  it.each(cases)('%s', (_title, descriptor, category, level) => {
    const r = classifyField(descriptor);
    expect(r.category).toBe(category);
    expect(r.level).toBe(level);
    expect(r.reason.length).toBeGreaterThan(5);
    expect(r.confidence).toBeGreaterThan(0);
    expect(r.confidence).toBeLessThanOrEqual(1);
  });

  it('explains value matches', () => {
    expect(classifyField({ name: 'remarks', value: 'BQWPS4821K' }).reason).toBe(
      'Value matches PAN format',
    );
    expect(classifyField({ name: 'salary' }).reason).toBe('Field name mentions salary');
  });

  it('is more confident when signals agree', () => {
    const one = classifyField({ name: 'pan' }).confidence;
    const two = classifyField({ name: 'pan', label: 'PAN', value: 'BQWPS4821K' }).confidence;
    expect(two).toBeGreaterThan(one);
  });

  it('splits names', () => {
    expect(splitWords('monthlyIncome')).toEqual(['monthly', 'income']);
    expect(splitWords('PAN_number-field x')).toEqual(['pan', 'number', 'field', 'x']);
    expect(splitWords('IFSCCode')).toEqual(['ifsc', 'code']);
  });
});

describe('classifyForm', () => {
  it('matches the declared table for every persona', () => {
    for (const persona of Object.values(PERSONA_BY_ID)) {
      const p = persona.profile;
      const values = { ...p, ...(p.health ?? {}), statement: persona.statementCsv };
      const result = classifyForm(FIELDS, values);
      for (const f of FIELDS) {
        if (f.liveScan) continue;
        expect([f.id, result[f.id].category, result[f.id].level]).toEqual([
          f.id,
          f.category,
          f.level,
        ]);
      }
    }
  });

  it('never lowers a declared level', () => {
    const r = classifyForm(FIELDS, { monthlyIncome: 1 });
    expect(r.monthlyIncome.level).toBe('HIGH');
  });

  it('raises a field when its value is more sensitive', () => {
    const r = classifyForm(FIELDS, { purpose: 'BQWPS4821K' });
    expect(r.purpose.category).toBe('IDENTITY');
    expect(r.purpose.level).toBe('HIGH');
  });

  it('scores notes by what is inside them', () => {
    expect(classifyForm(FIELDS, { notes: 'Kitchen work in March' }).notes.level).toBe('NONE');
    const mixed = classifyForm(FIELDS, {
      notes: 'Call 9000000001. Salary goes to account 50100123456.',
    }).notes;
    expect(mixed.level).toBe('HIGH');
    expect(mixed.category).toBe('FINANCIAL');
    expect(mixed.spans.map((s) => s.type)).toEqual(['PHONE', 'BANK_ACCOUNT']);
  });
});
