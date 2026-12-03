import {movementStamp} from './movementTime';
import {tr} from '../i18n';
import type {Movement, Tool} from '../types/domain';

/**
 * What an instrument's uses were on a past day, from the movements the app keeps: every correction of the uses is
 * recorded as "Διόρθωση χρήσεων · 3 → 4" with its time, and the creation of an instrument as "Δημιουργία …". The uses on
 * a day are the "after" of the last correction up to the end of that day; if every correction came later, the "before"
 * of the first one; an instrument never corrected has the uses it has now. Only the corrections are known: a use
 * changed without a movement is not in the history.
 */
export interface UsesOnDay {
  /** The day (YYYY-MM-DD). */
  day: string;
  byId: Map<string, {uses: number; existed: boolean}>;
}

const CORRECTION = /^(?:Διόρθωση χρήσεων|Uses corrected)\s*·\s*(\d+)\s*→\s*(\d+)/;
/**
 * The same change told by what is left: "Διόρθωση χρήσεων · υπόλοιπο 4 → 3 · 7/10 χρήσεις", or a use in a patient
 * recorded afterwards, "Χρήση σε ασθενή · υπόλοιπο 4 → 3 · 7/10 χρήσεις".
 */
const CORRECTION_LEFT =
  /^(?:Διόρθωση χρήσεων|Uses corrected|Χρήση σε ασθενή|Use in a patient)\s*·\s*(?:υπόλοιπο|left)\s*(-?\d+)\s*→\s*(-?\d+)\s*·\s*(\d+)\s*\/\s*(\d+)/;

/** The uses before and after a correction, from its movement's text (either way it is written); none: not one. */
export const correctionOf = (status: string): {from: number; to: number} | undefined => {
  const left = CORRECTION_LEFT.exec(status);
  if (left) {
    const limit = Number(left[4]);
    return {from: limit - Number(left[1]), to: limit - Number(left[2])};
  }
  const used = CORRECTION.exec(status);
  return used ? {from: Number(used[1]), to: Number(used[2])} : undefined;
};

/**
 * How a correction of the uses is written in the history: by what is left when there is a limit (what the user reads
 * on the instrument), "υπόλοιπο 4 → 3 · 7/10 χρήσεις"; by the uses made when there is none.
 */
export const correctionText = (before: number, after: number, limit: number | undefined, label: string) =>
  limit
    ? `${label} · ${tr('υπόλοιπο')} ${limit - before} → ${limit - after} · ${after}/${limit} ${tr('χρήσεις')}`
    : `${label} · ${before} → ${after}`;
const barcodeOf = (label: string) => label.split(' · ')[0].trim().toUpperCase();

/** The end of a day (YYYY-MM-DD) as a time, local. */
export const endOfDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
};

type Step = {stamp: number; from: number; to: number};

/**
 * Corrections made in the same minute become one step, from where the first started to where the last ended. Their
 * order is not kept (the minute is the only time stored, and a batch of them is saved in any order), so it is found
 * from the numbers: along a chain 0 → 1 → 2 → 3 only the start is left without an arrival and the end without a
 * departure. A run that goes back to where it began (up and down) has no end to find and keeps the order given.
 */
const perMinute = (steps: Step[]): Step[] => {
  const byMinute = new Map<number, Step[]>();
  for (const step of steps) byMinute.set(step.stamp, [...(byMinute.get(step.stamp) || []), step]);
  return [...byMinute.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([stamp, group]) => {
      const net = new Map<number, number>();
      for (const {from, to} of group) {
        net.set(from, (net.get(from) ?? 0) - 1);
        net.set(to, (net.get(to) ?? 0) + 1);
      }
      const starts = [...net].filter(([, n]) => n < 0).map(([v]) => v);
      const ends = [...net].filter(([, n]) => n > 0).map(([v]) => v);
      return starts.length === 1 && ends.length === 1
        ? {stamp, from: starts[0], to: ends[0]}
        : {stamp, from: group[0].from, to: group[group.length - 1].to};
    });
};

export const usesOnDay = (tools: Tool[], movements: Movement[], day: string, now = Date.now()): UsesOnDay => {
  const cutoff = endOfDay(day);
  const corrections = new Map<string, Array<{stamp: number; from: number; to: number}>>();
  const created = new Map<string, number>();
  // The movements are kept newest first: walking them oldest first keeps corrections of the same minute in order.
  for (const m of [...movements].reverse()) {
    if (m.assetKind !== 'TOOL' || m.undoes) continue;
    const barcode = barcodeOf(m.asset);
    const stamp = movementStamp(m.at);
    if (!stamp) continue;
    const found = correctionOf(m.status);
    if (found) {
      const list = corrections.get(barcode) || [];
      list.push({stamp, ...found});
      corrections.set(barcode, list);
    } else if (/^(Δημιουργία|Created)/.test(m.status)) {
      created.set(barcode, Math.min(created.get(barcode) ?? Infinity, stamp));
    }
  }
  const byId = new Map<string, {uses: number; existed: boolean}>();
  for (const t of tools) {
    // The history under its earlier barcodes (edited or reissued) is its own too.
    const barcodes = [t.barcode, ...(t.legacyBarcodes || [])].map(b => b.toUpperCase());
    const list = perMinute(barcodes.flatMap(b => corrections.get(b) || []));
    const madeAt = Math.min(...barcodes.map(b => created.get(b) ?? Infinity));
    const upTo = list.filter(c => c.stamp <= cutoff);
    const uses =
      cutoff >= now ? t.uses || 0 : upTo.length ? upTo[upTo.length - 1].to : list.length ? list[0].from : t.uses || 0;
    byId.set(t.id, {uses, existed: (madeAt === Infinity ? 0 : madeAt) <= cutoff});
  }
  return {day, byId};
};

/** 2026-11-01 → 1/11/2026 */
export const dayLabel = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return `${d}/${m}/${y}`;
};
