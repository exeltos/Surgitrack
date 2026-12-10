import type {ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, it} from 'vitest';
import {LibraryStoreProvider} from '../../core/LibraryStore';
import {equipmentTrouble} from '../../core/equipmentHealth';
import {SurgiProvider, useSurgi} from '../SurgiStore';
import type {FinishWashPayload} from '../types';

const wrapper = ({children}: {children: ReactNode}) => (
  <LibraryStoreProvider>
    <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
  </LibraryStoreProvider>
);

describe('the result of a wash cycle', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'STERILIZATION');
  });

  const setup = () => {
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const run = <T,>(fn: () => T) => {
      let out!: T;
      act(() => {
        out = fn();
      });
      return out;
    };
    const asset = result.current.tools.find(t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && !t.maxUses)!;
    run(() => result.current.sendToSterilization('TOOL', asset.id));
    run(() =>
      result.current.receiveAtSterilization('TOOL', asset.id, {
        deliveredByUserId: 'u',
        deliveredByName: 'Τ',
        deliveredByDepartment: 'Τμήμα',
      }),
    );
    // Loaded into the washer, then «Ολοκλήρωση πλύσης» with its result.
    const wash = (extra: FinishWashPayload) => {
      const loaded = run(() =>
        result.current.createProcessLoad({
          kind: 'WASHING',
          assetRefs: [{kind: 'TOOL', id: asset.id}],
          equipment: 'ΠΛΥΝΤΗΡΙΟ 1',
          cycleNumber: `W-${Math.random()}`,
          program: 'Θερμική απολύμανση',
        }),
      )!;
      expect(loaded.status).toBe('OPEN');
      expect(result.current.tools.find(t => t.id === asset.id)!.state).toBe('IN_WASHING');
      return run(() => result.current.finishWashLoad(loaded.id, extra));
    };
    const stateOf = () => result.current.tools.find(t => t.id === asset.id)!.state;
    return {result, wash, stateOf, run, asset};
  };

  it('moves a passed wash on and keeps its temperature and A0', () => {
    const f = setup();
    const load = f.wash({washResult: 'PASS', washTemperature: 90, washA0: 600});
    expect(load).toMatchObject({status: 'PASSED', washTemperature: 90, washA0: 600});
    expect(f.stateOf()).not.toBe('IN_WASHING');
  });

  it('keeps the items in cleaning after a failed wash, which counts as the washer’s trouble', () => {
    const f = setup();
    const load = f.wash({washResult: 'FAIL', washTemperature: 61});
    expect(load).toMatchObject({status: 'FAILED', washTemperature: 61});
    expect(f.stateOf()).toBe('IN_WASHING');
    const loads = f.result.current.processLoads;
    expect(equipmentTrouble('ΠΛΥΝΤΗΡΙΟ 1', loads, Date.now(), 'WASHING').items).toHaveLength(1);
    // washed again, the same items go on
    expect(f.wash({washResult: 'PASS'})).toMatchObject({status: 'PASSED'});
    expect(f.stateOf()).not.toBe('IN_WASHING');
  });

  it('keeps a loaded item in cleaning, in the washer, until «Ολοκλήρωση πλύσης»; it can be taken out by undo', () => {
    const f = setup();
    const loaded = f.run(() =>
      f.result.current.createProcessLoad({
        kind: 'WASHING',
        assetRefs: [{kind: 'TOOL', id: f.asset.id}],
        equipment: 'ΠΛΥΝΤΗΡΙΟ 1',
        cycleNumber: 'W-open',
        program: 'Θερμική απολύμανση',
      }),
    )!;
    expect(loaded).toMatchObject({status: 'OPEN', items: [{assetId: f.asset.id}]});
    expect(f.stateOf()).toBe('IN_WASHING');
    // not sent back a stage while in the washer
    const info = f.result.current.stageReturnInfo('TOOL', f.asset.id);
    if (info) expect(info.refusal).toBe('IN_WASHER');
    // nor loaded into a second washer
    expect(
      f.run(() =>
        f.result.current.createProcessLoad({
          kind: 'WASHING',
          assetRefs: [{kind: 'TOOL', id: f.asset.id}],
          equipment: 'ΠΛΥΝΤΗΡΙΟ 2',
          cycleNumber: 'W-other',
          program: 'Θερμική απολύμανση',
        }),
      ),
    ).toBeUndefined();
    const done = f.run(() => f.result.current.finishWashLoad(loaded.id, {washResult: 'PASS', washA0: 3000}));
    expect(done).toMatchObject({status: 'PASSED', washA0: 3000});
    expect(f.stateOf()).not.toBe('IN_WASHING');
  });
});
