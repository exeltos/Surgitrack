import {describe, expect, it} from 'vitest';
import {assetSheetHtml} from '../assetSheet';
import type {Movement} from '../../../types/domain';

const move = (over: Partial<Movement>): Movement => ({
  id: 'm',
  asset: 'T000001 · ΨΑΛΙΔΙ',
  assetKind: 'TOOL',
  from: 'ΧΕΙΡΟΥΡΓΕΙΟ',
  to: 'ΑΠΟΣΤΕΙΡΩΣΗ',
  status: 'Αποστολή προς αποστείρωση',
  at: '10/12/2026 09:00',
  by: 'Νίκος Δοκιμαστής',
  ...over,
});

describe('assetSheetHtml uses on patients', () => {
  it('lists each patient once per day with department and who, leaving out undone uses', () => {
    const html = assetSheetHtml({
      kind: 'TOOL',
      asset: {barcode: 'T000001', name: 'ΨΑΛΙΔΙ', state: 'IN_DEPARTMENT'},
      movements: [
        move({id: 'a', patientCode: 'PT-100', at: '10/12/2026 09:00'}),
        move({id: 'b', patientCode: 'pt-100', at: '10/12/2026 09:30', status: 'Ηλεκτρονική αποστολή'}),
        move({id: 'c', patientCode: 'PT-200', at: '11/12/2026 10:00', by: 'Ελένη Δοκιμή'}),
        move({id: 'd', patientCode: 'PT-300', at: '12/12/2026 10:00'}),
        move({id: 'e', at: '12/12/2026 11:00'}),
      ],
      issues: [],
      undone: new Set(['d']),
    });
    expect(html).toContain('Χρήσεις σε ασθενείς · 2');
    expect(html).toContain('PT-200');
    expect(html).toContain('Ελένη Δοκιμή');
    expect(html).not.toContain('PT-300');
    expect(html.match(/PT-100|pt-100/gi)).toHaveLength(1);
  });

  it('says so when there are no uses', () => {
    const html = assetSheetHtml({
      kind: 'SET',
      asset: {barcode: 'S000001', name: 'ΣΕΤ', state: 'IN_DEPARTMENT'},
      members: [],
      movements: [],
      issues: [],
    });
    expect(html).toContain('Δεν υπάρχουν χρήσεις.');
  });
});
