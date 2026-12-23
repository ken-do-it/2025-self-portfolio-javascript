export function addDays(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0,10);
}
export function weekend(today: string) {
  const weekday = new Date(today).getUTCDay();
  const saturday = addDays(today, weekday === 0 ? -1 : 6 - weekday);
  return {date: weekday === 0 ? today : saturday, until:addDays(saturday,1)};
}
