export function plural(n: number, one: string, few: string, many: string): string {
  const d = n % 10, h = n % 100
  return h >= 11 && h <= 14 ? many : d === 1 ? one : d >= 2 && d <= 4 ? few : many
}
