import { FIELD_BY_ID, type FieldId } from '@datashadow/shared';

export function fieldMeta(id: FieldId) {
  const f = FIELD_BY_ID[id];
  return { id: `field-${id}`, label: f.label, name: f.name, autoComplete: f.autocomplete };
}

export function formatAadhaarInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatPanInput(value: string): string {
  return value
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 10);
}
