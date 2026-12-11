import {describe, expect, it} from 'vitest';
import {roundUsesRefund} from '../usesRefund';
import {undoneIds} from '../movementUndo';
import type {Movement, Tool} from '../../types/domain';

const tool = {
  id: 't1',
  barcode: 'T014168',
  name: 'FORCEP',
  uses: 8,
  maxUses: 14,
  state: 'IN_DEPARTMENT',
  mode: 'STANDALONE',
} as Tool;
const send = (over: Partial<Movement> = {}): Movement =>
  ({
    id: 's',
    asset: 'T014168 · FORCEP',
    assetKind: 'TOOL',
    from: 'ΧΕΙΡΟΥΡΓΕΙΟ',
    to: 'Αποστείρωση',
    status: 'Ηλεκτρονική αποστολή · −1 χρήση σε 1 εργαλείο · Χρήσεις 8/14 - Υπόλοιπο 6',
    at: '10/12/2026 14:28',
    by: 'Π',
    undo: {
      action: 'DISPATCH',
      kind: 'TOOL',
      id: 't1',
      after: 'PENDING_STERILIZATION',
      usesCounted: true,
      took: {t1: 1},
      assets: [],
    },
    ...over,
  }) as Movement;
const later = (status: string, at = '11/12/2026 07:12'): Movement =>
  ({id: status, asset: 'T014168 · FORCEP', assetKind: 'TOOL', from: '', to: '', status, at, by: 'Π'}) as Movement;

describe('the uses a return to the department gives back', () => {
  it('are those its round’s send counted', () => {
    const movements = [later('Φυσική παραλαβή · χωρίς εμφανή απόκλιση'), send()];
    expect(roundUsesRefund('TOOL', 't1', [], [tool], movements)).toEqual([
      {kind: 'TOOL', id: 't1', barcode: 'T014168', name: 'FORCEP', before: 8, after: 7, limit: 14},
    ]);
  });
  it('are none once delivered, already put back, undone, or never counted', () => {
    const none = (movements: Movement[]) => roundUsesRefund('TOOL', 't1', [], [tool], movements);
    expect(none([later('Παράδοση / παραλαβή ολοκληρώθηκε'), send()])).toEqual([]);
    expect(none([later('Επιστροφή στο τμήμα'), send()])).toEqual([]);
    expect(none([later('Αναίρεση: αποστολή'), {...later('x'), undoes: 's'} as Movement, send()])).toEqual([]);
    expect(none([send({undo: {...send().undo!, usesCounted: false}})])).toEqual([]);
  });
});

describe('a round given up by a return to the department', () => {
  it('no longer holds: its send (and its patient) and what followed are undone, a delivered round stays', () => {
    const delivered = [
      later('Παράδοση / παραλαβή ολοκληρώθηκε', '10/12/2026 10:38'),
      send({id: 'old', at: '10/12/2026 07:15'}),
    ];
    const round = [
      later('Επιστροφή στο τμήμα', '11/12/2026 08:00'),
      later('Φορτίο πλυντηρίου L1 · Πλυντήριο 1', '11/12/2026 07:28'),
      later('Φυσική παραλαβή · χωρίς εμφανή απόκλιση', '11/12/2026 07:12'),
      send({patientCode: '10717023'}),
    ];
    const undone = undoneIds([...round, ...delivered]);
    expect([...undone].sort()).toEqual(
      ['Φορτίο πλυντηρίου L1 · Πλυντήριο 1', 'Φυσική παραλαβή · χωρίς εμφανή απόκλιση', 's'].sort(),
    );
    // The return undone: the round holds again.
    const back = {...later('x', '11/12/2026 09:00'), id: 'u', undoes: 'Επιστροφή στο τμήμα'} as Movement;
    expect(undoneIds([back, ...round]).has('s')).toBe(false);
  });
});
