import {describe, expect, it} from 'vitest';
import {equipmentChangeOf, equipmentChanges} from '../equipmentChanges';
import type {Movement} from '../../types/domain';

const move = (id: string, at: string, status: string, extra: Partial<Movement> = {}) =>
  ({
    id,
    asset: `${id} · ΛΑΒΙΔΑ`,
    assetKind: 'TOOL',
    from: 'Set S1',
    to: 'Set S2',
    status,
    at,
    by: 'Α',
    ...extra,
  }) as Movement;

describe('equipment changes', () => {
  it('tells a new item, a move between Sets and one out of use from the daily round', () => {
    expect(equipmentChangeOf('Δημιουργία φυσικού εργαλείου · μεμονωμένο σε χρήση')).toBe('NEW');
    expect(equipmentChangeOf('Δημιουργία Set · 12 εργαλεία')).toBe('NEW');
    expect(equipmentChangeOf('Μεταφορά εργαλείου σε Σετ')).toBe('MOVE');
    expect(equipmentChangeOf('Προσθήκη εργαλείου στη σύνθεση Σετ')).toBe('MOVE');
    expect(equipmentChangeOf('Αφαίρεση εργαλείου από Σετ')).toBe('MOVE');
    // New records say «Σετ»; records written before still say «Set».
    expect(equipmentChangeOf('Δημιουργία Σετ · 12 εργαλεία')).toBe('NEW');
    expect(equipmentChangeOf('Μεταφορά εργαλείου σε Set')).toBe('MOVE');
    expect(equipmentChangeOf('Αφαίρεση εργαλείου από Set')).toBe('MOVE');
    expect(equipmentChangeOf('Αντικατάσταση στη σύνθεση από T2')).toBe('MOVE');
    expect(equipmentChangeOf('Αντικατάσταση εργαλείου T1')).toBe('MOVE');
    expect(equipmentChangeOf('Συμπλήρωση ορίου χρήσεων (10/10) · αυτόματα εκτός χρήσης')).toBe('OUT');
    expect(equipmentChangeOf('Απόσυρση · Φθορά')).toBe('OUT');
    expect(equipmentChangeOf('Παραλαβή παραγγελίας · νέο εργαλείο στο Απόθεμα')).toBe('NEW');
    expect(equipmentChangeOf('Αποστολή προς αποστείρωση')).toBeUndefined();
    expect(equipmentChangeOf('Παραλαβή στην Αποστείρωση')).toBeUndefined();
    expect(equipmentChangeOf('Διόρθωση χρήσεων · Χρήσεις 2/10 - Υπόλοιπο 8')).toBeUndefined();
  });

  it('lists them newest first from a day on, the ones made together as one', () => {
    const since = new Date(2026, 11, 1).getTime();
    const list = equipmentChanges(
      [
        move('T1', '03/12/2026 10:00', 'Προσθήκη εργαλείου στη σύνθεση Σετ'),
        move('T2', '03/12/2026 10:00', 'Προσθήκη εργαλείου στη σύνθεση Σετ'),
        move('T3', '04/12/2026 09:00', 'Δημιουργία φυσικού εργαλείου · μεμονωμένο σε χρήση', {from: '', to: 'ΜΕΘ'}),
        move('T4', '04/12/2026 09:30', 'Αποστολή προς αποστείρωση'),
        move('T5', '20/11/2026 09:00', 'Μεταφορά εργαλείου σε Σετ'),
      ],
      since,
    );
    expect(list.map(c => [c.kind, c.moves.map(m => m.id)])).toEqual([
      ['NEW', ['T3']],
      ['MOVE', ['T1', 'T2']],
    ]);
  });

  it('leaves out what an undone dispatch caused', () => {
    const list = [
      move('D1', '2026-12-03T10:00:00Z', 'Αποστολή προς αποστείρωση'),
      move('R1', '2026-12-03T10:00:00Z', 'Συμπλήρωση ορίου χρήσεων (10/10) · αυτόματα εκτός χρήσης', {causedBy: 'D1'}),
      move('U1', '2026-12-03T10:05:00Z', 'Αναίρεση αποστολής', {undoes: 'D1'}),
    ];
    expect(equipmentChanges(list, 0)).toEqual([]);
  });

  it('keeps moves from different places apart', () => {
    const list = [
      move('A', '2026-12-03T10:00:00Z', 'Μεταφορά εργαλείου στο Απόθεμα', {from: 'Set S1', to: 'Απόθεμα'}),
      move('B', '2026-12-03T10:00:00Z', 'Μεταφορά εργαλείου στο Απόθεμα', {from: 'Set S3', to: 'Απόθεμα'}),
    ];
    expect(equipmentChanges(list, 0)).toHaveLength(2);
  });

  it('keeps instruments taken out of use for different reasons apart', () => {
    const list = [
      move('A', '2026-12-03T10:00:00Z', 'Απόσυρση · Φθορά · χρήσεις 9/10'),
      move('B', '2026-12-03T10:00:00Z', 'Απόσυρση · Σπάσιμο · χρήσεις 3/10'),
      move('C', '2026-12-03T10:00:00Z', 'Απόσυρση · Φθορά · χρήσεις 9/10'),
    ];
    expect(equipmentChanges(list, 0).map(c => c.moves.length)).toEqual([2, 1]);
  });

  it('keeps Sets and instruments apart', () => {
    const list = [
      move('A', '2026-12-03T10:00:00Z', 'Επαναφορά από τον Κάδο', {to: 'Απόθεμα'}),
      move('B', '2026-12-03T10:00:00Z', 'Επαναφορά από τον Κάδο', {to: 'Απόθεμα', assetKind: 'SET'}),
    ];
    expect(equipmentChanges(list, 0)).toHaveLength(2);
  });
});
