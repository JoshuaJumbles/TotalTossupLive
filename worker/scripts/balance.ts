/**
 * Prints how fair every Sheet is: each side's chance of winning a Night
 * and how long a Night runs, from the real engines. See src/balance.ts
 * for how the figures are worked out and why there are two methods.
 *
 *   npm run balance
 *   npm run balance -- --max-lean 3
 *
 * Exits non-zero if any Sheet leans past the limit, or if the sampled
 * Nights disagree with the exact figure (which means the exact figure is
 * wrong, not the Sheet).
 *
 * It is also a design tool. --sheet narrows the table to the Sheets whose
 * id, style, name or Family matches, and --set changes one value in those
 * Sheets' configs for this run only, printing the result under the real
 * one:
 *
 *   npm run balance -- --sheet trifecta
 *   npm run balance -- --sheet barricade --set humans.action.target=5
 *   npm run balance -- --sheet rooftop --set humans.defense.pushValue=1 --set demons.defense.pushValue=1
 *
 * Nothing is written anywhere: a change that looks good still has to be
 * made in presets.ts (and in the Sheet's art) by hand.
 */

import type { Sheet } from '../../shared/src/index';
import { MAX_LEAN_POINTS, agrees, allSheets, leanPoints, sheetBalance, type SheetBalance } from '../src/balance';

interface Options {
  maxLean: number;
  sheet: string | null;
  sets: { path: string[]; value: unknown; text: string }[];
}

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

function parseArgs(argv: string[]): Options {
  const options: Options = { maxLean: MAX_LEAN_POINTS, sheet: null, sets: [] };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = argv[++i];
    if (value === undefined) fail(`${flag} needs a value`);
    if (flag === '--max-lean') {
      options.maxLean = Number(value);
      if (!Number.isFinite(options.maxLean) || options.maxLean < 0) fail(`--max-lean takes a number of points, not "${value}"`);
    } else if (flag === '--sheet') {
      options.sheet = value.toLowerCase();
    } else if (flag === '--set') {
      const equals = value.indexOf('=');
      if (equals < 1) fail(`--set takes path=value, not "${value}"`);
      const raw = value.slice(equals + 1);
      let parsed: unknown = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // Not JSON, so it is a plain word: an icon name, say.
      }
      options.sets.push({ path: value.slice(0, equals).split('.'), value: parsed, text: value });
    } else {
      fail(`unknown option ${flag}`);
    }
  }
  if (options.sets.length > 0 && !options.sheet) fail('--set needs --sheet, so it is clear which Sheets it changes');
  return options;
}

/** A copy of the Sheet with the --set changes applied. Every step of a
 * path but the last has to exist already, so a mistyped path is an error
 * rather than a new field nothing reads. */
function withChanges(sheet: Sheet, sets: Options['sets']): Sheet {
  const config = structuredClone(sheet.config) as unknown as Record<string, unknown>;
  for (const { path, value, text } of sets) {
    let at: Record<string, unknown> = config;
    for (const step of path.slice(0, -1)) {
      const next = at[step];
      if (next === null || typeof next !== 'object') fail(`--set ${text}: "${sheet.id}" has no "${step}" on that path`);
      at = next as Record<string, unknown>;
    }
    at[path[path.length - 1]] = value;
  }
  return { ...sheet, config: config as unknown as Sheet['config'] };
}

const percent = (chance: number) => `${(chance * 100).toFixed(2)}%`;

function row(label: string, balance: SheetBalance, maxLean: number): { cells: string[]; problem: boolean } {
  const { exact, sampled } = balance;
  const lean = leanPoints(exact.humans);
  const favoured = lean < 0.005 ? 'even' : `${exact.humans > 0.5 ? 'humans' : 'demons'} +${lean.toFixed(2)}`;
  const notes: string[] = [];
  if (lean > maxLean) notes.push(`past the ${maxLean}-point limit`);
  if (!agrees(balance)) {
    notes.push(`sampled Nights disagree (${percent(sampled.humans)} humans, ${sampled.rounds.toFixed(2)} rounds) -- check POSITION_KEYS`);
  }
  return {
    cells: [label, percent(exact.humans), percent(1 - exact.humans), favoured, exact.rounds.toFixed(1), String(sampled.rounds95), notes.join('; ')],
    problem: notes.length > 0,
  };
}

function printTable(rows: string[][]): void {
  const header = ['Sheet', 'Humans', 'Demons', 'Lean', 'Rounds', '95% within', ''];
  const widths = header.map((_, column) => Math.max(...[header, ...rows].map((cells) => cells[column].length)));
  const line = (cells: string[]) =>
    cells
      .map((cell, column) => (column === 0 || column === cells.length - 1 ? cell.padEnd(widths[column]) : cell.padStart(widths[column])))
      .join('  ')
      .trimEnd();
  console.log(line(header));
  console.log(widths.map((width) => '-'.repeat(width)).join('  ').trimEnd());
  for (const cells of rows) console.log(line(cells));
}

const options = parseArgs(process.argv.slice(2));

const sheets = allSheets().filter(
  (sheet) =>
    options.sheet === null ||
    [sheet.id, sheet.style, sheet.name, sheet.familyId].some((text) => text.toLowerCase().includes(options.sheet as string)),
);
if (sheets.length === 0) fail(`no Sheet matches "${options.sheet}"`);

const families = [...new Set(sheets.map((sheet) => sheet.familyId))];
let problems = 0;

for (const familyId of families) {
  const rows: string[][] = [];
  const humans: number[] = [];
  for (const sheet of sheets.filter((candidate) => candidate.familyId === familyId)) {
    const real = sheetBalance(sheet);
    // Two Sheets can share a name (Rock Paper Flipper repeats its three
    // at a second health), so those rows carry the id as well.
    const shared = sheets.filter((other) => other.name === sheet.name).length > 1;
    const realRow = row(shared ? `${sheet.name} (${sheet.id})` : sheet.name, real, options.maxLean);
    rows.push(realRow.cells);
    if (realRow.problem) problems++;
    humans.push(real.exact.humans);

    if (options.sets.length > 0) {
      const changed = row(`  with ${options.sets.map((set) => set.text).join(', ')}`, sheetBalance(withChanges(sheet, options.sets)), options.maxLean);
      rows.push(changed.cells);
    }
  }

  const average = humans.reduce((sum, chance) => sum + chance, 0) / humans.length;
  console.log(`\n${familyId} -- humans win ${percent(average)} across ${humans.length} Sheet${humans.length === 1 ? '' : 's'}`);
  printTable(rows);
}

console.log('');
if (problems > 0) {
  console.log(`${problems} Sheet${problems === 1 ? '' : 's'} need a look (limit: ${options.maxLean} points either way).`);
  process.exitCode = 1;
} else {
  console.log(`Every Sheet is within ${options.maxLean} points of even.`);
}
