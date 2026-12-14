import {describe, expect, it} from 'vitest';
import {buildReport, type ReportFilters, type ReportInput} from '../buildReport';
import {reportSummary} from '../reportSummary';
import type {SurgicalCount} from '../../../store/types';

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
  countResult: 'ALL',
} as ReportFilters;
const count = (over: Partial<SurgicalCount>): SurgicalCount => ({
  id: 'c',
  setId: 's1',
  patientCode: 'PT-1',
  expected: 3,
  counted: 3,
  result: 'OK',
  note: '',
  at: '11/12/2026 08:00',
  by: 'Νίκος Α.',
  signed: true,
  mode: 'ITEM',
  ...over,
});
const input = (counts: SurgicalCount[]) =>
  ({
    counts,
    sets: [
      {id: 's1', barcode: 'S100', name: 'Σετ λαπαροσκόπησης', department: 'Χειρουργείο'},
      {id: 's2', barcode: 'S200', name: 'Σετ τοκετού', department: 'Αίθουσα τοκετών'},
    ],
    tools: [{id: 't1', barcode: 'T001', name: 'Λαβίδα', setId: 's1', department: 'Χειρουργείο'}],
    warningThreshold: 3,
  }) as unknown as ReportInput;

describe('the instrument counts report', () => {
  const counts = [
    count({id: 'a'}),
    count({id: 'b', counted: 2, result: 'MISSING', missing: ['T001'], at: '11/12/2026 10:00', mode: 'ITEM'}),
    count({id: 'c', setId: 's2', at: '10/12/2026 09:00', mode: 'BULK'}),
  ];

  it('lists every signed count, the newest first, without the patient code', () => {
    const {rows, columns} = buildReport('counts', input(counts), filters);
    expect(rows.map(r => [r.countId, r.barcode, r.counted, r.result, r.missing])).toEqual([
      ['b', 'S100', '2/3', 'Ελλείψεις', 'T001 Λαβίδα'],
      ['a', 'S100', '3/3', 'Πλήρης', '—'],
      ['c', 'S200', '3/3', 'Πλήρης', '—'],
    ]);
    expect(JSON.stringify(rows)).not.toContain('PT-1');
    expect(columns.map(c => c.key)).not.toContain('patientCode');
    const chips = Object.fromEntries(reportSummary('counts', rows, 3).map(c => [c.label, c.value]));
    expect(chips).toEqual({Σύνολο: 3, Πλήρεις: 2, 'Με ελλείψεις': 1});
  });

  it('keeps one department, or only the counts with shortages', () => {
    const byDepartment = buildReport('counts', input(counts), {...filters, department: 'Αίθουσα τοκετών'});
    expect(byDepartment.rows.map(r => r.countId)).toEqual(['c']);
    const short = buildReport('counts', input(counts), {...filters, countResult: 'MISSING'});
    expect(short.rows.map(r => r.countId)).toEqual(['b']);
  });
});
