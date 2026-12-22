/** Whether a font file holds one of the letters, by its "U+0000-00FF, U+0131" list. */
export function covers(range: string, letters: ReadonlySet<number>): boolean {
  if (!range.trim()) return true;
  const parts = range.split(",").map((part) => {
    const [from, until] = part.trim().replace(/^u\+/i, "").split("-");
    return [Number.parseInt(from.replaceAll("?", "0"), 16), Number.parseInt((until ?? from).replaceAll("?", "F"), 16)] as const;
  });
  for (const letter of letters) if (parts.some(([from, until]) => letter >= from && letter <= until)) return true;
  return false;
}
