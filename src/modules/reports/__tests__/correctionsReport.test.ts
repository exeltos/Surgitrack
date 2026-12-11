import {describe, expect, it} from 'vitest';
import {buildReport, type ReportFilters, type ReportInput} from '../buildReport';
import {reportSummary} from '../reportSummary';
import type {Movement} from '../../../types/domain';

const filters = {
  group: 'department',
  department: 'ALL',
  specialty: 'ALL',
  assetKind: 'ALL',
  status: 'ALL',
  issueStatus: 'ALL',
  issueType: 'ALL',
  usageFilter: 'ALL',
  loadStatus: 'ALL',
  sterilizerName: 'ALL',
  expiryState: 'ALL',
  signature: 'ALL',
} as ReportFilters;
const move = (over: Partial<Movement>): Movement => ({
  id: 'm',
  asset: 'T014168 · FENESTRAT. BIPOLAR FORCEP 8 MM',
  assetKind: 'TOOL',
  from: 'Καθαρισμός',
  to: 'ΧΕΙΡΟΥΡΓΕΙΟ',
  status: 'Επιστροφή στο τμήμα',
  at: '11/12/2026 08:06',
  by: 'Μαρία Π.',
  ...over,
});
const input = (movements: Movement[]) => ({movements, warningThreshold: 3}) as unknown as ReportInput;

describe('the undos & returns report', () => {
  it('lists every undo and every return by hand, the newest first, and nothing else', () => {
    const movements = [
      move({id: 'a', note: 'Δεν χρησιμοποιήθηκε'}),
      move({id: 'b', status: 'Αναίρεση: Φυσική παραλαβή', undoes: 'x', at: '11/12/2026 09:00', note: 'Λάθος tablet'}),
      move({id: 'c', status: 'Φυσική παραλαβή · χωρίς εμφανή απόκλιση', at: '11/12/2026 07:12'}),
    ];
    const {rows} = buildReport('corrections', input(movements), filters);
    expect(rows.map(r => [r.type, r.barcode, r.action, r.note])).toEqual([
      ['Αναίρεση', 'T014168', 'Φυσική παραλαβή', 'Λάθος tablet'],
      ['Επιστροφή', 'T014168', 'Επιστροφή στο τμήμα', 'Δεν χρησιμοποιήθηκε'],
    ]);
    const chips = Object.fromEntries(reportSummary('corrections', rows, 3).map(c => [c.label, c.value]));
    expect(chips).toEqual({Σύνολο: 2, Αναιρέσεις: 1, Επιστροφές: 1});
  });
});
