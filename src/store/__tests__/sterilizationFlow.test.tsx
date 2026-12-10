import type {ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, it} from 'vitest';
import {LibraryStoreProvider, useLibraries} from '../../core/LibraryStore';
import {SurgiProvider, useSurgi} from '../SurgiStore';
import type {AssetKind} from '../../types/domain';
import type {ReleaseProcessLoadPayload} from '../types';

const wrapper = ({children}: {children: ReactNode}) => (
  <LibraryStoreProvider>
    <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
  </LibraryStoreProvider>
);

const deliverer = {deliveredByUserId: 'u-dept', deliveredByName: 'ΝΟΣΗΛΕΥΤΗΣ ΤΕΣΤ', deliveredByDepartment: 'Τμήμα'};
const receiver = {receivedByUserId: 'u-dept', receivedByName: 'ΝΟΣΗΛΕΥΤΗΣ ΤΕΣΤ', receivedByDepartment: 'Τμήμα'};
const passingRelease: ReleaseProcessLoadPayload = {
  physicalParametersOk: true,
  chemicalIndicatorOk: true,
  packagingIntegrityOk: true,
  biologicalIndicatorResult: 'NOT_REQUIRED',
  decision: 'RELEASED',
};

/** Drives the store like the Sterilization screens do, one action at a time (state updates between actions). */
const setup = () => {
  const {result} = renderHook(() => useSurgi(), {wrapper});
  const s = () => result.current;
  // A standalone instrument back in its department with no usage limit, so nothing but the flow decides.
  const asset = s().tools.find(t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && !t.maxUses)!;
  const kind: AssetKind = 'TOOL';
  const state = () => s().tools.find(x => x.id === asset.id)!.state;
  const instrument = () => s().tools.find(x => x.id === asset.id)!;
  const act1 = <T,>(fn: () => T) => {
    let out!: T;
    act(() => {
      out = fn();
    });
    return out;
  };
  const send = () => act1(() => s().sendToSterilization(kind, asset.id));
  const receive = () => act1(() => s().receiveAtSterilization(kind, asset.id, deliverer));
  const wash = () => {
    const loaded = act1(() =>
      s().createProcessLoad({
        kind: 'WASHING',
        assetRefs: [{kind, id: asset.id}],
        equipment: 'ΠΛΥΝΤΗΡΙΟ 1',
        cycleNumber: 'W-1',
        program: 'ΘΕΡΜΙΚΗ',
      }),
    );
    return loaded && act1(() => s().finishWashLoad(loaded.id, {washResult: 'PASS'}));
  };
  const prepare = () =>
    act1(() =>
      s().recordPreparation(kind, asset.id, {
        toolIds: [asset.id],
        checkedToolIds: [asset.id],
        allOk: true,
      }),
    );
  const pack = (shelfLifeMonths?: number) =>
    act1(() =>
      s().completeWorkflowCheckpoint(kind, asset.id, {
        stageId: 'PACKAGING',
        checks: [true, true, true],
        shelfLifeMonths,
      }),
    );
  /** Loads the sterilizer; the load stays in the sterilizer until its cycle ends. */
  const load = (chemicalIndicatorResult: 'PASS' | 'FAIL' = 'PASS', cycleNumber = 'S-1') =>
    act1(() =>
      s().createProcessLoad({
        kind: 'STERILIZATION',
        assetRefs: [{kind, id: asset.id}],
        equipment: 'ΚΛΙΒΑΝΟΣ 1',
        cycleNumber,
        program: '134°C',
        chemicalIndicatorResult,
      }),
    );
  const finish = (loadId: string, result: 'PASSED' | 'FAILED' = 'PASSED') =>
    act1(() => s().finishProcessLoad(loadId, result));
  /** Loads the sterilizer and ends the cycle (a failed device cycle ends at once). */
  const sterilize = (chemicalIndicatorResult: 'PASS' | 'FAIL' = 'PASS', cycleNumber = 'S-1') => {
    const created = load(chemicalIndicatorResult, cycleNumber);
    return created?.status === 'OPEN' ? finish(created.id) : created;
  };
  const release = (loadId: string, over: Partial<ReleaseProcessLoadPayload> = {}) =>
    act1(() => s().releaseProcessLoad(loadId, {...passingRelease, ...over}));
  const deliver = () => act1(() => s().completeDeliveryToDepartment(kind, asset.id, receiver));
  /** Runs the asset through to a sterilization load awaiting release. */
  const toAwaitingRelease = () => {
    send();
    receive();
    wash();
    prepare();
    pack();
    return sterilize()!;
  };
  return {
    s,
    asset,
    kind,
    state,
    instrument,
    send,
    receive,
    wash,
    prepare,
    pack,
    load,
    finish,
    sterilize,
    release,
    deliver,
    toAwaitingRelease,
  };
};

describe('sterilization flow', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'STERILIZATION');
  });

  it('has a plain demo instrument to run the flow with', () => {
    expect(setup().asset).toBeTruthy();
  });

  it('takes an instrument from its department to sterile and back, recording every step', () => {
    const f = setup();
    const movementsBefore = f.s().movements.length;
    expect(f.state()).toBe('IN_DEPARTMENT');

    f.send();
    expect(f.state()).toBe('PENDING_STERILIZATION');

    const receipt = f.receive()!;
    expect(receipt.assetId).toBe(f.asset.id);
    expect(receipt.receivedByName).toBeTruthy();
    expect(f.state()).toBe('IN_WASHING');

    const wash = f.wash()!;
    expect(wash.status).toBe('PASSED');
    expect(f.state()).toBe('IN_PREPARATION');

    f.prepare();
    expect(f.state()).toBe('IN_PACKAGING');

    f.pack();
    expect(f.state()).toBe('IN_STERILIZATION');

    const sterilizationsBefore = f.instrument().sterilizations || 0;
    const load = f.sterilize()!;
    expect(load.status).toBe('AWAITING_RELEASE');
    expect(f.state()).toBe('AWAITING_RELEASE');
    expect(f.instrument().sterilizations).toBe(sterilizationsBefore + 1);

    const released = f.release(load.id)!;
    expect(released.status).toBe('RELEASED');
    expect(released.releasedAt).toBeTruthy();
    expect(f.state()).toBe('READY_FOR_PICKUP');
    expect(f.s().sterilizationReleases.some(r => r.loadId === load.id && r.decision === 'RELEASED')).toBe(true);

    const delivery = f.deliver()!;
    expect(delivery.assetId).toBe(f.asset.id);
    expect(f.state()).toBe('IN_DEPARTMENT');

    // Every step left a traceability entry: dispatch, receipt, wash, preparation, packaging, cycle, release, delivery.
    expect(f.s().movements.length - movementsBefore).toBeGreaterThanOrEqual(8);
    expect(f.s().receipts.some(r => r.assetId === f.asset.id)).toBe(true);
    expect(f.s().preparations.some(p => p.assetId === f.asset.id)).toBe(true);
    expect(f.s().sterilizationCycles.some(c => c.loadId === load.id && c.result === 'PASSED')).toBe(true);
    expect(f.s().deliveries.some(d => d.assetId === f.asset.id)).toBe(true);
  });

  it('only accepts an asset into a load while it is in the matching stage', () => {
    const f = setup();
    // In its department: neither a washing nor a sterilization load may take it.
    const loadsBefore = f.s().processLoads.length;
    expect(f.wash()).toBeUndefined();
    expect(f.sterilize()).toBeUndefined();
    expect(f.s().processLoads.length).toBe(loadsBefore);
    expect(f.state()).toBe('IN_DEPARTMENT');

    // Received but not yet washed: still no sterilization.
    f.send();
    f.receive();
    expect(f.sterilize()).toBeUndefined();
    expect(f.state()).toBe('IN_WASHING');
  });

  it('does not deliver an asset that has not been released', () => {
    const f = setup();
    f.send();
    f.receive();
    const deliveriesBefore = f.s().deliveries.length;
    expect(f.deliver()).toBeUndefined();
    expect(f.s().deliveries.length).toBe(deliveriesBefore);
    expect(f.state()).toBe('IN_WASHING');
  });

  it('refuses a stage checkpoint unless every check is ticked', () => {
    const f = setup();
    f.send();
    f.receive();
    f.wash();
    f.prepare();
    expect(f.state()).toBe('IN_PACKAGING');
    const before = f.s().workflowCheckpoints.length;
    expect(
      f.s().completeWorkflowCheckpoint('TOOL', f.asset.id, {stageId: 'PACKAGING', checks: [true, false, true]}),
    ).toBeUndefined();
    expect(f.s().workflowCheckpoints.length).toBe(before);
    expect(f.state()).toBe('IN_PACKAGING');
  });

  it('washes through a washer load, and without a washer only where the hospital allows it', () => {
    const {result} = renderHook(() => ({s: useSurgi(), l: useLibraries()}), {wrapper});
    const asset = result.current.s.tools.find(
      t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && !t.maxUses,
    )!;
    const state = () => result.current.s.tools.find(t => t.id === asset.id)!.state;
    act(() => void result.current.s.sendToSterilization('TOOL', asset.id));
    act(() => void result.current.s.receiveAtSterilization('TOOL', asset.id, deliverer));
    expect(state()).toBe('IN_WASHING');
    const washWithoutWasher = () =>
      act(
        () =>
          void result.current.s.completeWorkflowCheckpoint('TOOL', asset.id, {
            stageId: 'WASHING',
            checks: [true, true, true],
          }),
      );
    washWithoutWasher();
    expect(state()).toBe('IN_WASHING');
    expect(result.current.s.toast?.warning).toBe(true);
    act(() => result.current.l.updateSterilizationWorkflow({washingPolicy: {allowWithoutWasher: true}}));
    washWithoutWasher();
    expect(state()).toBe('IN_PREPARATION');
  });

  it('handles an item left in a stage since turned off in the next enabled stage', () => {
    const {result} = renderHook(() => ({s: useSurgi(), l: useLibraries()}), {wrapper});
    const asset = result.current.s.tools.find(
      t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && !t.maxUses,
    )!;
    const ref = {kind: 'TOOL' as const, id: asset.id};
    const state = () => result.current.s.tools.find(t => t.id === asset.id)!.state;
    act(() => void result.current.s.sendToSterilization('TOOL', asset.id));
    act(() => void result.current.s.receiveAtSterilization('TOOL', asset.id, deliverer));
    act(
      () =>
        void result.current.s.createProcessLoad({
          kind: 'WASHING',
          assetRefs: [ref],
          equipment: 'ΠΛΥΝΤΗΡΙΟ 1',
          cycleNumber: 'W-1',
          program: 'ΘΕΡΜΙΚΗ',
        }),
    );
    act(
      () =>
        void result.current.s.finishWashLoad(
          result.current.s.processLoads.find(l => l.kind === 'WASHING' && l.status === 'OPEN')!.id,
          {washResult: 'PASS'},
        ),
    );
    act(
      () =>
        void result.current.s.recordPreparation('TOOL', asset.id, {
          toolIds: [asset.id],
          checkedToolIds: [asset.id],
          allOk: true,
        }),
    );
    expect(state()).toBe('IN_PACKAGING');
    // The hospital stops packing separately: the item waits for the sterilizer, not in a hidden stage.
    act(() =>
      result.current.l.updateSterilizationWorkflow({
        stages: result.current.l.sterilizationWorkflow.stages.map(stage =>
          stage.id === 'PACKAGING' ? {...stage, enabled: false} : stage,
        ),
      }),
    );
    act(
      () =>
        void result.current.s.createProcessLoad({
          kind: 'STERILIZATION',
          assetRefs: [ref],
          equipment: 'ΚΛΙΒΑΝΟΣ 1',
          cycleNumber: 'C-1',
          program: '134°C',
        }),
    );
    const load = result.current.s.processLoads.find(l =>
      l.items.some(i => i.assetId === asset.id && l.kind === 'STERILIZATION'),
    )!;
    expect(load).toBeTruthy();
    act(() => void result.current.s.finishProcessLoad(load.id, 'PASSED'));
    expect(state()).toBe('AWAITING_RELEASE');
  });

  describe('single-asset cycle (outside a load)', () => {
    const toSterilization = () => {
      const f = setup();
      f.send();
      f.receive();
      f.wash();
      f.prepare();
      f.pack();
      return f;
    };
    const cycle = (f: ReturnType<typeof setup>, indicatorResult: 'PASS' | 'FAIL') =>
      act(
        () =>
          void f.s().completeSterilizationCycle(f.kind, f.asset.id, {
            sterilizer: 'ΚΛΙΒΑΝΟΣ 2',
            cycleNumber: 'C-7',
            program: '134°C',
            indicatorResult,
          }),
      );
    const releaseCycle = (f: ReturnType<typeof setup>, over: Partial<ReleaseProcessLoadPayload> = {}) =>
      act(
        () =>
          void f.s().releaseSterilization(f.kind, f.asset.id, {
            ...passingRelease,
            cycleRecordId: f.s().sterilizationCycles.find(c => c.assetId === f.asset.id)!.id,
            ...over,
          }),
      );

    it('passes the cycle on to release, then to pickup', () => {
      const f = toSterilization();
      const before = f.instrument().sterilizations || 0;
      cycle(f, 'PASS');
      expect(f.state()).toBe('AWAITING_RELEASE');
      expect(f.instrument().sterilizations).toBe(before + 1);
      releaseCycle(f);
      expect(f.state()).toBe('READY_FOR_PICKUP');
      expect(f.s().sterilizationReleases[0]).toMatchObject({assetId: f.asset.id, decision: 'RELEASED'});
    });

    it('keeps a failed cycle in reprocessing without counting it', () => {
      const f = toSterilization();
      const before = f.instrument().sterilizations || 0;
      cycle(f, 'FAIL');
      expect(f.s().sterilizationCycles[0].result).toBe('FAILED');
      // Current behaviour: unlike a failed load (which goes back to reprocessing), a failed single
      // cycle leaves the asset in the sterilizer stage to be run again.
      expect(f.state()).toBe('IN_STERILIZATION');
      expect(f.instrument().sterilizations || 0).toBe(before);
      // Nothing is awaiting release, so a release is refused.
      const releases = f.s().sterilizationReleases.length;
      releaseCycle(f);
      expect(f.s().sterilizationReleases.length).toBe(releases);
    });

    it.each([
      ['chemical indicator not acceptable', {chemicalIndicatorOk: false}],
      ['packaging not intact', {packagingIntegrityOk: false}],
      ['physical parameters not acceptable', {physicalParametersOk: false}],
    ])('does not release when %s', (_label, over) => {
      const f = toSterilization();
      cycle(f, 'PASS');
      releaseCycle(f, over);
      expect(f.s().sterilizationReleases[0].decision).toBe('REPROCESS');
      expect(f.state()).toBe('IN_WASHING');
    });
  });

  describe('failed cycle', () => {
    it('returns the load to reprocessing, counts no sterilization and cannot be released', () => {
      const f = setup();
      f.send();
      f.receive();
      f.wash();
      f.prepare();
      f.pack();
      const sterilizationsBefore = f.instrument().sterilizations || 0;

      const load = f.sterilize('FAIL')!;
      expect(load.status).toBe('FAILED');
      expect(f.state()).toBe('IN_WASHING');
      expect(f.instrument().sterilizations || 0).toBe(sterilizationsBefore);
      expect(f.s().sterilizationCycles.find(c => c.loadId === load.id)!.result).toBe('FAILED');

      const releasesBefore = f.s().sterilizationReleases.length;
      expect(f.release(load.id)).toBeUndefined();
      expect(f.s().sterilizationReleases.length).toBe(releasesBefore);
    });
  });

  describe('release gate', () => {
    it.each([
      ['physical parameters not acceptable', {physicalParametersOk: false}],
      ['chemical indicator not acceptable', {chemicalIndicatorOk: false}],
      ['packaging not intact', {packagingIntegrityOk: false}],
      ['biological indicator failed', {biologicalIndicatorResult: 'FAIL' as const}],
      ['the operator chooses to reprocess', {decision: 'REPROCESS' as const}],
    ])('does not release when %s', (_label, over) => {
      const f = setup();
      const load = f.toAwaitingRelease();
      const result = f.release(load.id, over)!;
      expect(result.status).toBe('REPROCESS');
      expect(f.state()).toBe('IN_WASHING');
      expect(f.s().sterilizationReleases.find(r => r.loadId === load.id)!.decision).toBe('REPROCESS');
      // It must go through the whole process again before it can be delivered.
      expect(f.deliver()).toBeUndefined();
    });

    it('releases with only the biological indicator passed, and records both indicators', () => {
      const f = setup();
      const load = f.toAwaitingRelease();
      const result = f.release(load.id, {
        chemicalIndicatorOk: false,
        chemicalIndicatorResult: 'NOT_RECORDED',
        biologicalIndicatorResult: 'PASS',
      })!;
      expect(result.status).toBe('RELEASED');
      expect(result.chemicalIndicatorResult).toBe('NOT_RECORDED');
      expect(result.biologicalIndicatorResult).toBe('PASS');
    });

    it('does not release with no indicator recorded as passed, or with a failed chemical one', () => {
      const none = setup();
      const noneLoad = none.toAwaitingRelease();
      expect(
        none.release(noneLoad.id, {
          chemicalIndicatorOk: false,
          chemicalIndicatorResult: 'NOT_RECORDED',
          biologicalIndicatorResult: 'NOT_REQUIRED',
        })!.status,
      ).toBe('REPROCESS');
      const failed = setup();
      const failedLoad = failed.toAwaitingRelease();
      expect(
        failed.release(failedLoad.id, {
          chemicalIndicatorOk: false,
          chemicalIndicatorResult: 'FAIL',
          biologicalIndicatorResult: 'PASS',
        })!.status,
      ).toBe('REPROCESS');
    });

    it('releases only once: a released load cannot be released again', () => {
      const f = setup();
      const load = f.toAwaitingRelease();
      expect(f.release(load.id)!.status).toBe('RELEASED');
      const count = f.s().sterilizationReleases.length;
      expect(f.release(load.id)).toBeUndefined();
      expect(f.s().sterilizationReleases.length).toBe(count);
    });

    it('ignores a release for a washing load or an unknown load', () => {
      const f = setup();
      f.send();
      f.receive();
      const washing = f.wash()!;
      expect(f.release(washing.id)).toBeUndefined();
      expect(f.release('does-not-exist')).toBeUndefined();
    });
  });

  describe('recall', () => {
    const released = () => {
      const f = setup();
      const load = f.toAwaitingRelease();
      f.release(load.id);
      return {f, load};
    };
    // The Demo already holds a closed recall of its own: each test looks at its load's case.
    const casesOf = (f: ReturnType<typeof setup>, loadId: string) => f.s().recallCases.filter(c => c.loadId === loadId);
    const recall = (f: ReturnType<typeof setup>, loadId: string, reason: string) =>
      act(() => f.s().recallProcessLoad(loadId, reason));

    it('needs a reason and a released load', () => {
      const f = setup();
      const pending = f.toAwaitingRelease();
      recall(f, pending.id, 'Λόγος');
      expect(casesOf(f, pending.id)).toHaveLength(0);

      f.release(pending.id);
      recall(f, pending.id, '   ');
      expect(casesOf(f, pending.id)).toHaveLength(0);
      expect(f.s().processLoads.find(l => l.id === pending.id)!.status).toBe('RELEASED');
    });

    it('opens one case, pulls the instrument back to reprocessing and blocks its circulation', () => {
      const {f, load} = released();
      f.deliver();
      expect(f.state()).toBe('IN_DEPARTMENT');

      recall(f, load.id, 'Αποτυχία βιολογικού δείκτη');
      const loadAfter = f.s().processLoads.find(l => l.id === load.id)!;
      expect(loadAfter.status).toBe('RECALLED');
      expect(loadAfter.recallReason).toBe('Αποτυχία βιολογικού δείκτη');
      expect(casesOf(f, load.id)).toHaveLength(1);
      const item = casesOf(f, load.id)[0].items[0];
      // It was already out in the department when the recall opened.
      expect(item.status).toBe('OUTSTANDING');
      expect(f.state()).toBe('PENDING_STERILIZATION');

      // The same load cannot be recalled twice.
      recall(f, load.id, 'Ξανά');
      expect(casesOf(f, load.id)).toHaveLength(1);

      // A recalled asset may not circulate (dispatch is refused and nothing is recorded).
      const movements = f.s().movements.length;
      f.send();
      expect(f.s().movements.length).toBe(movements);
    });

    it('closes the case when the recalled instrument is reprocessed and released again', () => {
      const {f, load} = released();
      recall(f, load.id, 'Έλεγχος κλιβάνου');
      expect(casesOf(f, load.id)[0].status).toBe('OPEN');

      // The instrument came back from the shelf: receive it again and run it through the process.
      f.receive();
      expect(casesOf(f, load.id)[0].items[0].status).toBe('REPROCESSING');
      f.wash();
      f.prepare();
      f.pack();
      const again = f.sterilize('PASS', 'S-2')!;
      f.release(again.id);

      expect(casesOf(f, load.id)[0].items[0].status).toBe('CLOSED');
      expect(casesOf(f, load.id)[0].status).toBe('CLOSED');
      expect(casesOf(f, load.id)[0].closedAt).toBeTruthy();
      expect(f.state()).toBe('READY_FOR_PICKUP');
    });
  });

  describe('receipt count', () => {
    const pendingSet = (f: ReturnType<typeof setup>) => f.s().sets.find(x => x.state === 'PENDING_STERILIZATION')!;
    const receiveSet = (f: ReturnType<typeof setup>, over: object) => {
      const set = pendingSet(f);
      act(() => void f.s().receiveAtSterilization('SET', set.id, {...deliverer, checkPerformed: true, ...over}));
      return set;
    };

    it('opens an issue and corrects the set when pieces are missing', () => {
      const f = setup();
      const set = pendingSet(f);
      const expected = f.s().tools.filter(t => t.setId === set.id).length;
      expect(expected).toBeGreaterThan(1);
      const issuesBefore = f.s().issues.length;

      receiveSet(f, {checkedCount: expected - 1, checkResult: 'MISSING', checkNote: 'Λείπει ένα εργαλείο'});

      const receipt = f.s().receipts.find(r => r.assetId === set.id)!;
      expect(receipt.checkResult).toBe('MISSING');
      expect(receipt.expected).toBe(expected);
      expect(receipt.checkedCount).toBe(expected - 1);
      expect(f.s().sets.find(x => x.id === set.id)!.actual).toBe(expected - 1);
      expect(f.s().issues.length).toBe(issuesBefore + 1);
      expect(f.s().issues[0]).toMatchObject({status: 'OPEN', type: 'Έλλειψη', note: 'Λείπει ένα εργαλείο'});
      expect(f.s().sets.find(x => x.id === set.id)!.state).toBe('IN_WASHING');
    });

    it('opens no issue when the count is complete', () => {
      const f = setup();
      const set = pendingSet(f);
      const expected = f.s().tools.filter(t => t.setId === set.id).length;
      const issuesBefore = f.s().issues.length;

      receiveSet(f, {checkedCount: expected, checkResult: 'OK'});

      expect(f.s().issues.length).toBe(issuesBefore);
      expect(f.s().receipts.find(r => r.assetId === set.id)!.checkResult).toBe('OK');
    });
  });

  it('gives the shelf life chosen at packaging from the release, and clears it when sent back', () => {
    const f = setup();
    f.send();
    f.receive();
    f.wash();
    f.prepare();
    f.pack(2);
    expect(f.instrument().shelfLifeMonths).toBe(2);
    const load = f.sterilize()!;
    expect(f.instrument().sterileUntil).toBeUndefined();
    f.release(load.id);
    const expected = new Date();
    expected.setMonth(expected.getMonth() + 2);
    expect(f.instrument().sterileUntil?.slice(0, 7)).toBe(
      `${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, '0')}`,
    );
    const release = f.s().sterilizationReleases.find(r => r.loadId === load.id)!;
    expect(release.shelfLifeMonths).toBe(2);
    expect(release.sterileUntil).toBe(f.instrument().sterileUntil);
    f.deliver();
    expect(f.instrument().sterileUntil).toBe(release.sterileUntil);
    f.send();
    expect(f.instrument().sterileUntil).toBeUndefined();
  });

  it('uses the hospital default shelf life when none was chosen', () => {
    const f = setup();
    const load = f.toAwaitingRelease();
    f.release(load.id);
    expect(f.instrument().shelfLifeMonths).toBe(6);
  });

  it('keeps a load in the sterilizer until the end of its cycle, then sends it to release', () => {
    const f = setup();
    f.send();
    f.receive();
    f.wash();
    f.prepare();
    f.pack();
    const running = f.load()!;
    expect(running.status).toBe('OPEN');
    expect(f.state()).toBe('IN_STERILIZATION');
    expect(f.s().sterilizationCycles.some(c => c.loadId === running.id)).toBe(false);
    // A load still in the sterilizer cannot be released.
    expect(f.release(running.id)).toBeUndefined();
    const finished = f.finish(running.id)!;
    expect(finished.status).toBe('AWAITING_RELEASE');
    expect(finished.completedAt).toBeTruthy();
    expect(f.state()).toBe('AWAITING_RELEASE');
    expect(f.s().sterilizationCycles.find(c => c.loadId === running.id)?.result).toBe('PASSED');
    // The notice names the load by its sterilizer and cycle, not its id, and is not a warning.
    expect(f.s().toast?.text).toContain('«ΚΛΙΒΑΝΟΣ 1 · κύκλος S-1»');
    expect(f.s().toast?.text).not.toContain(running.id);
    expect(f.s().toast?.warning).toBe(false);
    f.release(running.id);
    expect(f.state()).toBe('READY_FOR_PICKUP');
  });

  it('sends the whole load back to reprocessing when the cycle fails', () => {
    const f = setup();
    f.send();
    f.receive();
    f.wash();
    f.prepare();
    f.pack();
    const running = f.load()!;
    const failed = f.finish(running.id, 'FAILED')!;
    expect(failed.status).toBe('FAILED');
    // Told as a warning («Προσοχή»), not as «Ολοκληρώθηκε».
    expect(f.s().toast?.warning).toBe(true);
    expect(f.state()).not.toBe('AWAITING_RELEASE');
    expect(f.state()).not.toBe('IN_STERILIZATION');
  });

  it('records a pending biological indicator later: a pass keeps the release', () => {
    const f = setup();
    const load = f.toAwaitingRelease();
    f.release(load.id, {biologicalIndicatorResult: 'PENDING'});
    expect(f.s().processLoads.find(l => l.id === load.id)).toMatchObject({
      status: 'RELEASED',
      biologicalIndicatorResult: 'PENDING',
    });
    act(() => f.s().recordBiologicalResult(load.id, 'PASS'));
    expect(f.s().processLoads.find(l => l.id === load.id)).toMatchObject({
      status: 'RELEASED',
      biologicalIndicatorResult: 'PASS',
    });
    expect(f.state()).toBe('READY_FOR_PICKUP');
  });

  it('recalls the whole load when the pending biological indicator fails', () => {
    const f = setup();
    const load = f.toAwaitingRelease();
    f.release(load.id, {biologicalIndicatorResult: 'PENDING'});
    f.deliver();
    expect(f.state()).toBe('IN_DEPARTMENT');
    act(() => f.s().recordBiologicalResult(load.id, 'FAIL'));
    expect(f.s().processLoads.find(l => l.id === load.id)).toMatchObject({
      status: 'RECALLED',
      biologicalIndicatorResult: 'FAIL',
    });
    expect(f.s().recallCases.some(c => c.loadId === load.id && c.status === 'OPEN')).toBe(true);
    expect(f.state()).toBe('PENDING_STERILIZATION');
    expect(f.instrument().sterileUntil).toBeUndefined();
  });

  it('leaves an item already back in a new cycle where it is when its old load is recalled', () => {
    const f = setup();
    const load = f.toAwaitingRelease();
    f.release(load.id);
    f.deliver();
    f.send();
    f.receive();
    expect(f.state()).toBe('IN_WASHING');
    act(() => f.s().recallProcessLoad(load.id, 'Έλεγχος'));
    expect(f.s().processLoads.find(l => l.id === load.id)?.status).toBe('RECALLED');
    expect(f.state()).toBe('IN_WASHING');
  });
});
