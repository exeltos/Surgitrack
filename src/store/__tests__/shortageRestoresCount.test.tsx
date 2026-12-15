import type {ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, it} from 'vitest';
import {LibraryStoreProvider} from '../../core/LibraryStore';
import {SurgiProvider, useSurgi} from '../SurgiStore';

const wrapper = ({children}: {children: ReactNode}) => (
  <LibraryStoreProvider>
    <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
  </LibraryStoreProvider>
);

describe('a Set counted short, its shortage closed', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
  });

  const countShort = () => {
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const set = result.current.sets.find(
      s =>
        !result.current.issues.some(i => i.status === 'OPEN' && i.asset.startsWith(`${s.barcode} `)) &&
        result.current.tools.filter(t => t.setId === s.id).length > 1,
    )!;
    const members = result.current.tools.filter(t => t.setId === set.id && t.state !== 'RETIRED').length;
    act(() => {
      result.current.recordCount({
        setId: set.id,
        assetKind: 'SET',
        counted: members - 1,
        expected: members,
        result: 'MISSING',
        mode: 'ITEM',
      } as never);
    });
    const issue = result.current.issues.find(
      i => i.status === 'OPEN' && i.type === 'Έλλειψη' && i.asset.startsWith(`${set.barcode} `),
    )!;
    expect(result.current.sets.find(s => s.id === set.id)!.actual).toBe(members - 1);
    return {result, set, members, issue};
  };

  it('found or restored: the Set counts its instruments again', () => {
    const {result, set, members, issue} = countShort();
    act(() => result.current.resolveIssues([issue.id], 'Βρέθηκε', {restoreSetCount: true}));
    expect(result.current.sets.find(s => s.id === set.id)!.actual).toBe(members);
  });

  it('accepted as a deviation: the count stays as counted', () => {
    const {result, set, members, issue} = countShort();
    act(() => result.current.resolveIssues([issue.id], 'Αποδεκτή απόκλιση'));
    expect(result.current.sets.find(s => s.id === set.id)!.actual).toBe(members - 1);
  });
});
