import type {ReactNode} from 'react';
import {MemoryRouter} from 'react-router-dom';
import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, it} from 'vitest';
import {LibraryStoreProvider} from '../../../core/LibraryStore';
import {SurgiProvider} from '../../../store/SurgiStore';
import {useSterilizationPage} from '../useSterilizationPage';

const wrapper = ({children}: {children: ReactNode}) => (
  <MemoryRouter>
    <LibraryStoreProvider>
      <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
    </LibraryStoreProvider>
  </MemoryRouter>
);

const openSet = () => {
  const {result} = renderHook(() => useSterilizationPage(), {wrapper});
  const set = result.current.sets.find(s => result.current.tools.filter(t => t.setId === s.id).length >= 2)!;
  act(() => result.current.openPreparation('SET', set));
  const tool = result.current.prepTools[0];
  const gapsBefore = result.current.prepMissingRequirements.map(req => req.code);
  act(() => result.current.reportIssue(tool.id, 'Βλάβη', 'Σπασμένο σκέλος'));
  return {result, set, tool, gapsBefore};
};

describe('a damaged instrument withdrawn during composition', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
  });

  it('goes to Service and the Set goes on without it, its gap accepted', () => {
    const {result, set, tool, gapsBefore} = openSet();
    act(() => result.current.withdrawFromSet(tool.id, 'SERVICE'));
    const after = result.current.tools.find(t => t.id === tool.id)!;
    expect(after.state).toBe('SERVICE');
    expect(after.setId).toBeUndefined();
    expect(result.current.prepTools.some(t => t.id === tool.id)).toBe(false);
    expect(result.current.prepDraft?.asset.id).toBe(set.id);
    // Only the place it left is accepted; a gap the Set already had is still to be handled.
    const accepted = result.current.prepMissingRequirements.filter(req =>
      result.current.acceptedMissingCodes.has(req.code),
    );
    expect(accepted.map(req => req.code)).toEqual([tool.code]);
    const others = result.current.prepMissingRequirements.filter(req => req.code !== tool.code);
    expect(others.map(req => req.code).every(code => gapsBefore.includes(code))).toBe(true);
    expect(result.current.prepMissingAccepted).toBe(others.length === 0);
  });

  it('does not accept along with it a gap its row already had', () => {
    const {result} = renderHook(() => useSterilizationPage(), {wrapper});
    const set = result.current.sets.find(s =>
      s.compositionTemplate?.some(
        req => result.current.tools.filter(t => t.setId === s.id && t.code === req.code).length >= 2,
      ),
    )!;
    act(() => result.current.openPreparation('SET', set));
    const first = result.current.prepTools.find(
      t => result.current.prepTools.filter(x => x.code === t.code).length >= 2,
    )!;
    const second = result.current.prepTools.find(t => t.code === first.code && t.id !== first.id)!;
    // One of the row already left the Set, its gap not accepted.
    act(() => result.current.moveTool(first.id, 'SERVICE'));
    const gap = result.current.prepMissingRequirements.find(req => req.code === first.code)!;
    act(() => result.current.withdrawFromSet(second.id, 'SERVICE'));
    const after = result.current.prepMissingRequirements.find(req => req.code === first.code)!;
    expect(after.missing).toBe(gap.missing + 1);
    expect(result.current.acceptedMissingCodes.has(first.code)).toBe(false);
    expect(result.current.prepMissingAccepted).toBe(false);
  });

  it('is put out of use for good when it cannot be repaired', () => {
    const {result, tool} = openSet();
    act(() => result.current.withdrawFromSet(tool.id, 'RETIRED'));
    const after = result.current.tools.find(t => t.id === tool.id);
    expect(after?.state ?? 'RETIRED').toBe('RETIRED');
    expect(result.current.prepTools.some(t => t.id === tool.id)).toBe(false);
    expect(result.current.acceptedMissingCodes.has(tool.code)).toBe(true);
    expect(result.current.issues.some(i => i.status === 'OPEN' && i.asset.startsWith(tool.barcode))).toBe(false);
  });
});
