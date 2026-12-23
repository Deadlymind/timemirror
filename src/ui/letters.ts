// How much room words take, without asking a browser: the report and the dial
// are drawn before anything can be measured.

const narrow = /[\sijlItfr.,:;'’|!()[\]·-]/;
const wide = /[mwMWOQ%@—…]/;
const bengali = /[\u09e6-\u09ef]/;
const full = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;

/** The width of a text in ems, a little on the safe side. */
export function emsOf(text: string): number {
  let sum = 0;
  for (const letter of text) sum += full.test(letter) ? 1 : bengali.test(letter) ? 0.64 : wide.test(letter) ? 0.8 : narrow.test(letter) ? 0.3 : 0.53;
  return sum;
}

/** The largest size up to `size` at which a text fits into `room`. */
export const fitted = (text: string, room: number, size: number): number => Math.min(size, room / Math.max(0.1, emsOf(text)));

/** As much of a text as fits into `ems`, with three dots when something is missing. */
export function shortened(text: string, ems: number): string {
  if (emsOf(text) <= ems) return text;
  let kept = "";
  for (const letter of text) {
    if (emsOf(`${kept}${letter}…`) > ems) break;
    kept += letter;
  }
  return kept.length < 2 ? "" : `${kept.trimEnd()}…`;
}

/** Breaks a text into lines of the given widths. What does not fit is cut in the last line. */
export function broken(text: string, widths: readonly number[]): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  for (let index = 0; index < widths.length && words.length; index += 1) {
    if (index === widths.length - 1) {
      lines.push(shortened(words.join(" "), widths[index]));
      break;
    }
    let line = words.shift() as string;
    while (words.length && emsOf(`${line} ${words[0]}`) <= widths[index]) line += ` ${words.shift()}`;
    lines.push(shortened(line, widths[index]));
  }
  return lines.filter(Boolean);
}
