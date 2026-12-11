import {movementStamp} from './movementTime';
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
 * The uses as they stand after a use or a correction, the way the user reads them on the instrument: how many were
 * made and what is left, "Χρήσεις 8/10 - Υπόλοιπο 2"; a correction adds what they were before, "(πριν 7/10)". Written
 * before, the other way round: "Υπόλοιπο 2 · χρήσεις 8/10".
 */
const LEFT =
  /(?:Υπόλοιπο|Left)\s*(-?\d+)\s*·\s*(?:χρήσεις|uses)\s*(\d+)\s*\/\s*(\d+)(?:\s*\((?:πριν|before)\s*(\d+)\s*\/)?/;
const USED =
  /(?:Χρήσεις|χρήσεις|Uses)\s*(\d+)\s*\/\s*(\d+)\s*-\s*(?:Υπόλοιπο|υπόλοιπο|left)\s*(-?\d+)(?:\s*\((?:πριν|before)\s*(\d+)\s*\/)?/;

/** «Χρήσεις 8/10 - Υπόλοιπο 2»: the uses made out of the limit, and what is left. */
export const usesLeftText = (uses: number, limit: number) => `Χρήσεις ${uses}/${limit} - Υπόλοιπο ${limit - uses}`;

/**
 * A movement's text as the history shows it: the uses as "Χρήσεις 8/10 - Υπόλοιπο 2" however they were written, and
 * without the words «καταγραφή χρήσης» (the uses say it).
 */
export const usesShown = (text: string) =>
  text
    .replace(
      /(?:Υπόλοιπο)\s*(-?\d+)\s*·\s*χρήσεις\s*(\d+)\s*\/\s*(\d+)/g,
      (_, left, uses, limit) => `Χρήσεις ${uses}/${limit} - Υπόλοιπο ${left}`,
    )
    .split(' · ')
    .filter(seg => !/^καταγραφή χρήσης$/i.test(seg.trim()))
    .join(' · ');

/** «−3 χρήσεις (clips)»: the uses one send took from an instrument used more than once in the operation. */
const SEVERAL = /−\s*(\d+)\s*χρήσεις\s*\(clips\)/;

/**
 * The uses before and after a change, from its movement's text: a correction ("Διόρθωση χρήσεων · 6 → 7", or by what is
 * left with what they were before), or a send recorded with what is left (one use, or the uses it says it took).
 */
export const correctionOf = (status: string): {from: number; to: number} | undefined => {
  const left = LEFT.exec(status);
  const used = USED.exec(status);
  const found = used ? {to: used[1], before: used[4]} : left ? {to: left[2], before: left[4]} : undefined;
  if (found) {
    const to = Number(found.to);
    const took = Number(SEVERAL.exec(status)?.[1] || 1);
    return {from: found.before !== undefined ? Number(found.before) : Math.max(0, to - took), to};
  }
  const corrected = CORRECTION.exec(status);
  return corrected ? {from: Number(corrected[1]), to: Number(corrected[2])} : undefined;
};

/**
 * How a correction of the uses is written in the history: by what is left when there is a limit (what the user reads
 * on the instrument), "Χρήσεις 8/10 - Υπόλοιπο 2 (πριν 7/10)"; by the uses made when there is none.
 */
export const correctionText = (before: number, after: number, limit: number | undefined, label: string) =>
  limit ? `${label} · ${usesLeftText(after, limit)} (πριν ${before}/${limit})` : `${label} · ${before} → ${after}`;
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

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The uses a send (of a Set or an instrument) took from its instruments, from what it kept of them before (to be undone). A send keeps the
 * uses it took from each instrument it counted; an older one only says so in its text: one use from each instrument
 * counted, or the uses written next to it ("−3 χρήσεις (clips) · T1"), none from one marked not used ("χωρίς χρήση: T1,
 * T2"), under any barcode the instrument had.
 */
const sendSteps = (m: Movement, toolsById: Map<string, Tool>): Array<[string, {from: number; to: number}]> => {
  if (!m.undo || !m.undo.usesCounted || m.undo.legacy || m.undo.action !== 'DISPATCH') return [];
  const took = m.undo.took;
  const notUsed = new Set(
    (/χωρίς χρήση:\s*([^·]+)/.exec(m.status)?.[1] || '')
      .split(',')
      .map(b => b.trim().toUpperCase())
      .filter(Boolean),
  );
  const steps: Array<[string, {from: number; to: number}]> = [];
  for (const asset of m.undo.assets) {
    const tool = asset.kind === 'TOOL' ? toolsById.get(asset.id) : undefined;
    const before = asset.before.uses;
    if (!tool || typeof before !== 'number') continue;
    const barcode = tool.barcode.toUpperCase();
    if (took) {
      if (took[asset.id]) steps.push([barcode, {from: before, to: before + took[asset.id]}]);
      continue;
    }
    if (!(tool.maxUses || tool.wearCheck)) continue;
    const barcodes = [tool.barcode, ...(tool.legacyBarcodes || [])].map(b => b.toUpperCase());
    if (barcodes.some(b => notUsed.has(b))) continue;
    const clips = new RegExp(
      `−\\s*(\\d+)\\s*χρήσεις\\s*\\(clips\\)\\s*·\\s*(?:${barcodes.map(escape).join('|')})(?![\\w-])`,
      'i',
    ).exec(m.status);
    steps.push([barcode, {from: before, to: before + Number(clips?.[1] || 1)}]);
  }
  return steps;
};

export const usesOnDay = (tools: Tool[], movements: Movement[], day: string, now = Date.now()): UsesOnDay => {
  const cutoff = endOfDay(day);
  const corrections = new Map<string, Array<{stamp: number; from: number; to: number}>>();
  const created = new Map<string, number>();
  // A move undone (a send made by mistake) changed nothing in the end: its uses were put back.
  const undone = new Set(movements.map(m => m.undoes).filter((id): id is string => !!id));
  // The movements are kept newest first: walking them oldest first keeps corrections of the same minute in order.
  const toolsById = new Map(tools.map(t => [t.id, t]));
  for (const m of [...movements].reverse()) {
    // Undone too: what a move undone recorded with it (the uses a return gave back, when the return is undone).
    if (m.undoes || undone.has(m.id) || (m.causedBy && undone.has(m.causedBy))) continue;
    const stamp = movementStamp(m.at);
    if (!stamp) continue;
    // A send keeps its instruments as they were before it: the uses it took are read from there, whatever the text.
    if (m.assetKind === 'SET' || (m.undo?.took && m.undo.action === 'DISPATCH')) {
      for (const [barcode, step] of sendSteps(m, toolsById)) {
        corrections.set(barcode, [...(corrections.get(barcode) || []), {stamp, ...step}]);
      }
      continue;
    }
    if (m.assetKind !== 'TOOL') continue;
    const barcode = barcodeOf(m.asset);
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
