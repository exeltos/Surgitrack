import {describe, expect, it} from 'vitest';
import {roundUsesRefund} from '../usesRefund';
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
