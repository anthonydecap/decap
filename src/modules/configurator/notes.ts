/**
 * [2026-12-05] Note names. MIDI only fixes note 60 as middle C; the octave number is a convention: C4 = 60 (scientific
 * pitch notation, Roland, most theory books, the default here and in PipeCreator), C3 = 60 (Yamaha, Cubase, Logic),
 * C5 = 60 (Cakewalk, FL Studio). Customers read all three, so a name is always shown WITH the MIDI number: "C4 (60)".
 * The same rules as u_Types.NootNaam in PipeCreator (setting MiddleCOctave).
 */
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** The octave number of middle C (MIDI 60) in each convention, for a selector. */
export const MIDDLE_C_OPTIONS = [
  { middleC: 4, label: "C4 = middle C (scientific, Roland)" },
  { middleC: 3, label: "C3 = middle C (Yamaha, Cubase, Logic)" },
  { middleC: 5, label: "C5 = middle C (Cakewalk, FL Studio)" },
] as const;

/** "C4" for 60 when middleC = 4; "C3" when 3; "C5" when 5. */
export function noteName(n: number, middleC = 4): string {
  if (!Number.isFinite(n) || n < 0 || n > 127) return "--";
  return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 5 + middleC}`;
}

/** "C4 (60)": the name in the chosen convention and the MIDI number, which is the same in every convention. */
export function noteLabel(n: number, middleC = 4): string {
  return `${noteName(n, middleC)} (${n})`;
}

/** "C4 (60) to C6 (84)" */
export function rangeLabel(from: number, to: number, middleC = 4): string {
  return `${noteLabel(from, middleC)} to ${noteLabel(to, middleC)}`;
}

/** The frequency of a MIDI note at A4 = 440 Hz, unambiguous in every convention (for quotes: "C2 (36), 65 Hz"). */
export function noteHz(n: number, a4 = 440): number {
  return a4 * 2 ** ((n - 69) / 12);
}
