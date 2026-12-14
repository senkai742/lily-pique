const formatter = new Intl.NumberFormat("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function money(value: number) {
  return "৳" + formatter.format(value);
}
