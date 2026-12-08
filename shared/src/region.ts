export const STATES = {
  DL: 'Delhi',
  HR: 'Haryana',
  PB: 'Punjab',
  HP: 'Himachal Pradesh',
  JK: 'Jammu and Kashmir',
  UP: 'Uttar Pradesh',
  UK: 'Uttarakhand',
  RJ: 'Rajasthan',
  GJ: 'Gujarat',
  MH: 'Maharashtra',
  MP: 'Madhya Pradesh',
  CG: 'Chhattisgarh',
  TG: 'Telangana',
  AP: 'Andhra Pradesh',
  KA: 'Karnataka',
  TN: 'Tamil Nadu',
  KL: 'Kerala',
  WB: 'West Bengal',
  OR: 'Odisha',
  AS: 'Assam',
  NE: 'Other North-East states',
  BR: 'Bihar',
  JH: 'Jharkhand',
  APS: 'Army Post Office',
} as const;

export type StateCode = keyof typeof STATES;
export const STATE_CODES = Object.keys(STATES) as StateCode[];

export const ZONES = {
  NORTH: 'North',
  WEST: 'West',
  SOUTH: 'South',
  EAST: 'East',
  NORTH_EAST: 'North-East',
  APS: 'Army Post Office',
} as const;

export type Zone = keyof typeof ZONES;
export const ZONE_CODES = Object.keys(ZONES) as Zone[];

// approximate postal-circle table keyed by the first two PIN digits; some circles straddle states
const PREFIX_TO_STATE: Record<string, StateCode> = {};
const assign = (state: StateCode, ...prefixes: number[]) => {
  for (const p of prefixes) PREFIX_TO_STATE[String(p)] = state;
};
assign('DL', 11);
assign('HR', 12, 13);
assign('PB', 14, 15, 16);
assign('HP', 17);
assign('JK', 18, 19);
assign('UP', 20, 21, 22, 23, 25, 27, 28);
assign('UK', 24, 26);
assign('RJ', 30, 31, 32, 33, 34);
assign('GJ', 36, 37, 38, 39);
assign('MH', 40, 41, 42, 43, 44);
assign('MP', 45, 46, 47, 48);
assign('CG', 49);
assign('TG', 50);
assign('AP', 51, 52, 53);
assign('KA', 56, 57, 58, 59);
assign('TN', 60, 61, 62, 63, 64);
assign('KL', 67, 68, 69);
assign('WB', 70, 71, 72, 73, 74);
assign('OR', 75, 76, 77);
assign('AS', 78);
assign('NE', 79);
assign('BR', 80, 84, 85);
assign('JH', 81, 82, 83);
assign('APS', 90, 91, 92, 93, 94, 95, 96, 97, 98, 99);

const STATE_ZONE: Record<StateCode, Zone> = {
  DL: 'NORTH',
  HR: 'NORTH',
  PB: 'NORTH',
  HP: 'NORTH',
  JK: 'NORTH',
  UP: 'NORTH',
  UK: 'NORTH',
  RJ: 'WEST',
  GJ: 'WEST',
  MH: 'WEST',
  MP: 'WEST',
  CG: 'WEST',
  TG: 'SOUTH',
  AP: 'SOUTH',
  KA: 'SOUTH',
  TN: 'SOUTH',
  KL: 'SOUTH',
  WB: 'EAST',
  OR: 'EAST',
  BR: 'EAST',
  JH: 'EAST',
  AS: 'NORTH_EAST',
  NE: 'NORTH_EAST',
  APS: 'APS',
};

export function pinToState(pin: string): StateCode | null {
  if (!/^[1-9]\d{5}$/.test(pin.trim())) return null;
  return PREFIX_TO_STATE[pin.trim().slice(0, 2)] ?? null;
}

export function pinToZone(pin: string): Zone | null {
  const trimmed = pin.trim();
  if (!/^[1-9]\d{5}$/.test(trimmed)) return null;
  const first = Number(trimmed[0]);
  const two = Number(trimmed.slice(0, 2));
  if (two === 78 || two === 79) return 'NORTH_EAST';
  if (first <= 2) return 'NORTH';
  if (first <= 4) return 'WEST';
  if (first <= 6) return 'SOUTH';
  if (first <= 8) return 'EAST';
  return 'APS';
}

export function zoneOfState(state: StateCode): Zone {
  return STATE_ZONE[state];
}

export function statesInZone(zone: Zone): StateCode[] {
  return STATE_CODES.filter((s) => STATE_ZONE[s] === zone);
}

export function isStateCode(value: string): value is StateCode {
  return value in STATES;
}

export function isZone(value: string): value is Zone {
  return value in ZONES;
}
