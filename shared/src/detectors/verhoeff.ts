// Verhoeff catches every single-digit error and every adjacent swap, which is why Aadhaar uses it
const d = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const p = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

const inv = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

function at(table: number[][], row: number, col: number): number {
  return table[row]![col]!;
}

function digitsOf(value: string): number[] | null {
  if (!/^\d+$/.test(value)) return null;
  return value.split('').map(Number);
}

export function verhoeffValid(value: string): boolean {
  const digits = digitsOf(value);
  if (!digits || digits.length < 2) return false;
  let c = 0;
  digits.reverse().forEach((digit, i) => {
    c = at(d, c, at(p, i % 8, digit));
  });
  return c === 0;
}

export function verhoeffCheckDigit(value: string): number {
  const digits = digitsOf(value);
  if (!digits) throw new Error('Digits only');
  let c = 0;
  digits.reverse().forEach((digit, i) => {
    c = at(d, c, at(p, (i + 1) % 8, digit));
  });
  return inv[c]!;
}
