const key = (entry) => `${entry.slot}/${entry.slug}`;

/**
 * Gives every entry its permanent number. Numbers of entries that are gone stay in
 * `retired`, so an entry that comes back opens in old links again.
 */
export function keepNumbers(previous, retired = {}, next, list) {
  const known = new Map([...Object.entries(retired), ...previous.map((entry) => [key(entry), entry.id])]);
  const numbered = list.map((entry) => ({ id: known.get(key(entry)) ?? next++, ...entry }));
  for (const entry of list) known.delete(key(entry));
  return { list: numbered, next, retired: Object.fromEntries(known) };
}
