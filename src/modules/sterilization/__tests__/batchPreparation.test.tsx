import type {ReactNode} from 'react';
import {MemoryRouter} from 'react-router-dom';
import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {LibraryStoreProvider} from '../../../core/LibraryStore';
import {SurgiProvider, useSurgi} from '../../../store/SurgiStore';
import {useSterilizationPage} from '../useSterilizationPage';

vi.mock('../printUtils', async importOriginal => ({
  ...(await importOriginal<typeof import('../printUtils')>()),
  printBarcodeLabels: vi.fn(() => true),
}));
import {printBarcodeLabels} from '../printUtils';

const wrapper = ({children}: {children: ReactNode}) => (
  <MemoryRouter>
    <LibraryStoreProvider>
      <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
    </LibraryStoreProvider>
  </MemoryRouter>
);

/** Three single instruments of one department waiting for composition. */
const setup = () => {
  const {result} = renderHook(() => ({page: useSterilizationPage(), store: useSurgi()}), {wrapper});
  const department = result.current.store.tools.find(t => t.mode === 'STANDALONE' && t.department)!.department!;
  const picked = result.current.store.tools
    .filter(t => t.mode === 'STANDALONE' && t.department === department)
    .slice(0, 3);
  for (const tool of picked) act(() => result.current.store.updateTool(tool.id, {state: 'IN_PREPARATION'}));
  return {result, department, ids: picked.map(t => t.id)};
};

describe('batch composition of single instruments', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
    vi.mocked(printBarcodeLabels).mockClear();
  });

  it('checks once, records each instrument on its own and prints a label for each', () => {
    const {result, department, ids} = setup();
    expect(ids.length).toBeGreaterThanOrEqual(2);
    act(() => result.current.page.openBatchPrep());
    act(() => result.current.page.pickBatchPrepDepartment(department));
    const chosen = result.current.page.batchPrepChosen.map(t => t.id);
    expect(chosen).toEqual(expect.arrayContaining(ids));
    expect(result.current.page.batchPrepReady).toBe(false);
    act(() =>
      result.current.page.setBatchPrepChecks({
        cleanDry: true,
        functionIntegrity: true,
        assembly: true,
        packaging: true,
        labelIndicator: true,
      }),
    );
    expect(result.current.page.batchPrepReady).toBe(true);
    const recordsBefore = result.current.store.preparations.length;
    act(() => result.current.page.completeBatchPrep());
    expect(printBarcodeLabels).toHaveBeenCalledTimes(1);
    expect(vi.mocked(printBarcodeLabels).mock.calls[0][0]).toHaveLength(chosen.length);
    expect(result.current.store.preparations.length).toBe(recordsBefore + chosen.length);
    for (const id of chosen) {
      expect(result.current.page.preparation.some(row => row.id === id)).toBe(false);
      expect(result.current.store.tools.find(t => t.id === id)!.state).not.toBe('IN_PREPARATION');
    }
    expect(result.current.page.batchPrepOpen).toBe(false);
  });

  it('leaves out an instrument with an open report and prints nothing when unticked', () => {
    const {result, department, ids} = setup();
    act(() => result.current.page.reportIssue(ids[0], 'Βλάβη', 'Σπασμένο σκέλος'));
    act(() => result.current.page.openBatchPrep());
    act(() => result.current.page.pickBatchPrepDepartment(department));
    expect(result.current.page.batchPrepRows.some(t => t.id === ids[0])).toBe(true);
    expect(result.current.page.batchPrepChosen.some(t => t.id === ids[0])).toBe(false);
    act(() => result.current.page.toggleBatchPrepTool(ids[0]));
    expect(result.current.page.batchPrepChosen.some(t => t.id === ids[0])).toBe(false);
    act(() => result.current.page.setBatchPrepPrint(false));
    act(() =>
      result.current.page.setBatchPrepChecks({
        cleanDry: true,
        functionIntegrity: true,
        assembly: true,
        packaging: true,
        labelIndicator: true,
      }),
    );
    act(() => result.current.page.completeBatchPrep());
    expect(printBarcodeLabels).not.toHaveBeenCalled();
    expect(result.current.page.preparation.some(row => row.id === ids[0])).toBe(true);
  });

  it('reports a problem from the details: the instrument is locked and left out, the others stay chosen', () => {
    const {result, department, ids} = setup();
    act(() => result.current.page.openBatchPrep());
    act(() => result.current.page.pickBatchPrepDepartment(department));
    act(() => result.current.page.setBatchPrepDetailId(ids[0]));
    expect(result.current.page.batchPrepDetail?.id).toBe(ids[0]);
    act(() => result.current.page.reportBatchPrepProblem(ids[0]));
    expect(result.current.page.batchPrepDetail).toBeUndefined();
    expect(result.current.page.issueTarget).toEqual({kind: 'TOOL', id: ids[0]});
    act(() => result.current.page.setIssueNote('Δεν κόβει'));
    act(() => result.current.page.saveIssueReport());
    expect(result.current.page.batchPrepOpen).toBe(true);
    expect(result.current.page.batchPrepChosen.some(t => t.id === ids[0])).toBe(false);
    expect(result.current.page.batchPrepChosen.some(t => t.id === ids[1])).toBe(true);
  });
});
