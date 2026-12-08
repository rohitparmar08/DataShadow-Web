export function generateLargeStatement(rows = 5000): string {
  const lines = ['date,description,debit,credit,balance'];
  let balance = 200_000;
  const start = Date.UTC(2026, 5, 1);
  for (let i = 0; i < rows; i++) {
    const day = new Date(start + Math.floor((i / rows) * 182) * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const isSalary = i % 160 === 0;
    const isEmi = i % 160 === 5;
    const credit = isSalary ? 92_000 : 0;
    const debit = isSalary ? 0 : isEmi ? 11_500 : 50 + ((i * 37) % 900);
    balance += credit - debit;
    const description = isSalary
      ? 'SALARY CREDIT TEST EMPLOYER'
      : isEmi
        ? 'NACH DR TEST CAR LOAN EMI'
        : `UPI/DR/${100000 + i}/TEST MERCHANT`;
    lines.push(`${day},${description},${debit || ''},${credit || ''},${balance}`);
  }
  return lines.join('\n');
}
