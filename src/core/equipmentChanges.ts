import type {Movement} from '../types/domain';
import {movementStamp} from './movementTime';
import {undoneIds} from './movementUndo';

/**
 * The changes to the equipment itself, out of all the movements: what the overview shows apart from the daily round
 * (send, receipt, washing, sterilizer, delivery), so that a new instrument, one moved from Set to Set or one taken
 * out of use is not lost among them.
 */
export type EquipmentChangeKind = 'NEW' | 'MOVE' | 'OUT';

const RULES: Array<[EquipmentChangeKind, RegExp]> = [
  [
    'NEW',
    /^(Δημιουργία (φυσικού εργαλείου|νέου φυσικού εργαλείου|Set|Σετ|από )|Επαναφορά από τον Κάδο|Αρχική καταχώριση|Παραλαβή παραγγελίας · νέο εργαλείο)/,
  ],
  [
    'MOVE',
    /^(Μεταφορά εργαλείου (σε Set|σε Σετ|στο Απόθεμα)|Προσθήκη εργαλείου στη σύνθεση|Αφαίρεση εργαλείου από (?:Set|Σετ)|Αφαίρεση από σύνθεση|Αντικατάσταση στη σύνθεση από|Αντικατάσταση εργαλείου )/,
  ],
  ['OUT', /^(Απόσυρση|Συμπλήρωση ορίου χρήσεων)/],
];

/** Which change to the equipment a movement is, if any. */
export const equipmentChangeOf = (status: string): EquipmentChangeKind | undefined =>
  RULES.find(([, rule]) => rule.test(status.trim()))?.[0];

/** One change, or several made together (the same kind, by the same person, in the same minute, from and to the same place). */
export interface EquipmentChange {
  key: string;
  kind: EquipmentChangeKind;
  /** What was done, as the first part of the movement's text says it. */
  head: string;
  moves: Movement[];
  stamp: number;
}

/** The changes to the equipment from `since` on, newest first, the ones made together as one. */
export const equipmentChanges = (movements: readonly Movement[], since: number): EquipmentChange[] => {
  const groups = new Map<string, EquipmentChange>();
  const undone = undoneIds(movements);
  const ordered = movements
    .map((m, index) => ({m, index, stamp: movementStamp(m.at)}))
    .filter(x => x.stamp >= since && !x.m.undoes && !undone.has(x.m.id))
    .sort((a, b) => b.stamp - a.stamp || a.index - b.index);
  for (const {m, stamp} of ordered) {
    const kind = equipmentChangeOf(m.status);
    if (!kind) continue;
    const head = m.status.split(' · ')[0].trim();
    // An instrument out of use carries its own reason and count after the head, shown for the whole group.
    const key = [kind, kind === 'OUT' ? m.status.trim() : head, stamp, m.by, m.from, m.to, m.assetKind].join('|');
    const group = groups.get(key);
    if (group) group.moves.push(m);
    else groups.set(key, {key: `${key}|${m.id}`, kind, head, moves: [m], stamp});
  }
  return [...groups.values()];
};
