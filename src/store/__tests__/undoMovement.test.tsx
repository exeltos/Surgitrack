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
const deliverer = {deliveredByUserId: 'u-dept', deliveredByName: 'ΝΟΣΗΛΕΥΤΗΣ ΤΕΣΤ', deliveredByDepartment: 'Τμήμα'};
const receiver = {receivedByUserId: 'u-dept', receivedByName: 'ΝΟΣΗΛΕΥΤΗΣ ΤΕΣΤ', receivedByDepartment: 'Τμήμα'};

const asRole = (role: string) => {
  sessionStorage.clear();
  localStorage.clear();
  sessionStorage.setItem('surgitrack-demo-role', role);
  const {result} = renderHook(() => useSurgi(), {wrapper});
  return () => result.current;
};

describe('undoing a movement made by mistake', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('lets the department cancel its own dispatch, putting it back as it was, sterile dates included', () => {
    const s = asRole('DEPARTMENT');
    const dept = s().currentUser.department;
    const tool = s().tools.find(t => t.department === dept && t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT')!;
    expect(tool).toBeTruthy();
    // Marked not used: no use is counted.
    act(() => void s().sendToSterilization('TOOL', tool.id, undefined, undefined, [tool.id]));
    expect(s().tools.find(t => t.id === tool.id)!.state).toBe('PENDING_STERILIZATION');
    expect(s().tools.find(t => t.id === tool.id)!.sterileUntil).toBeUndefined();

    const info = s().undoInfo('TOOL', tool.id)!;
    expect(info.ok).toBe(true);
    expect(info.movement.undo?.action).toBe('DISPATCH');
    expect(s().undoMovement('TOOL', tool.id, '')).toBe(false);

    act(() => void s().undoMovement('TOOL', tool.id, 'λάθος σάρωση'));
    const back = s().tools.find(t => t.id === tool.id)!;
    expect(back.state).toBe('IN_DEPARTMENT');
    expect(back.sterileUntil).toBe(tool.sterileUntil);
    const undoEntry = s().movements.find(m => m.undoes === info.movement.id)!;
    expect(undoEntry.note).toBe('λάθος σάρωση');
    expect(undoEntry.status).toMatch(/^Αναίρεση: /);
    // The dispatch stays in the history; it cannot be undone twice.
    expect(s().movements.some(m => m.id === info.movement.id)).toBe(true);
    expect(s().undoInfo('TOOL', tool.id)?.movement.id).not.toBe(info.movement.id);
  });

  it('cancels a Set sent with its limited-use instruments marked not used', () => {
    const s = asRole('ADMIN');
    const set = s().sets.find(x => x.state === 'IN_DEPARTMENT' && !x.maxUses)!;
    expect(set).toBeTruthy();
    const limited = s()
      .tools.filter(t => t.setId === set.id && (t.maxUses || t.wearCheck))
      .map(t => t.id);
    act(() => void s().sendToSterilization('SET', set.id, undefined, undefined, limited));
    expect(s().undoInfo('SET', set.id)?.movement.undo?.usesCounted).toBe(false);
    act(() => void s().undoMovement('SET', set.id, 'λάθος σάρωση'));
    expect(s().sets.find(x => x.id === set.id)!.state).toBe('IN_DEPARTMENT');
    expect(
      s()
        .tools.filter(t => t.setId === set.id)
        .every(t => t.state === 'IN_DEPARTMENT'),
    ).toBe(true);
  });

  it('keeps a dispatch that counted a use for the supervisor or the admin', () => {
    const s = asRole('DEPARTMENT');
    const dept = s().currentUser.department;
    const tool = s().tools.find(
      t => t.department === dept && t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && t.maxUses,
    );
    if (!tool) return;
    act(() => void s().sendToSterilization('TOOL', tool.id, 'PT-1'));
    const info = s().undoInfo('TOOL', tool.id)!;
    expect(info.ok).toBe(false);
    expect(!info.ok && info.reason).toBe('USE_COUNTED');
  });

  it('lets the admin undo a dispatch that took an instrument out of use at its limit', () => {
    const s = asRole('ADMIN');
    const tool = s().tools.find(t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && t.maxUses)!;
    expect(tool).toBeTruthy();
    // One use left: this dispatch reaches the limit.
    for (let i = tool.uses; i < tool.maxUses! - 1; i++) act(() => s().correctUses('TOOL', tool.id, 1));
    expect(s().tools.find(t => t.id === tool.id)!.uses).toBe(tool.maxUses! - 1);
    act(() => void s().sendToSterilization('TOOL', tool.id, 'PT-1'));
    expect(s().retiredTools.some(t => t.id === tool.id)).toBe(true);

    act(() => void s().undoMovement('TOOL', tool.id, 'λάθος εργαλείο'));
    const back = s().tools.find(t => t.id === tool.id)!;
    expect(back.state).toBe('IN_DEPARTMENT');
    expect(back.uses).toBe(tool.maxUses! - 1);
    expect(back.retiredAt).toBeUndefined();
  });

  it('lets Sterilization undo its own receipt and delivery of the day, one step at a time', () => {
    const s = asRole('STERILIZATION');
    const tool = s().tools.find(t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && !t.maxUses)!;
    act(() => void s().sendToSterilization('TOOL', tool.id));
    act(() => void s().receiveAtSterilization('TOOL', tool.id, deliverer));
    expect(s().tools.find(t => t.id === tool.id)!.state).toBe('IN_WASHING');

    const info = s().undoInfo('TOOL', tool.id)!;
    expect(info.movement.undo?.action).toBe('RECEIPT');
    expect(info.ok).toBe(true);
    const receiptId = info.movement.undo?.recordId;
    expect(s().receipts.some(r => r.id === receiptId)).toBe(true);
    act(() => void s().undoMovement('TOOL', tool.id, 'λάθος παραλαβή'));
    expect(s().tools.find(t => t.id === tool.id)!.state).toBe('PENDING_STERILIZATION');
    // The receipt stays recorded but no longer counts as done.
    expect(s().receipts.some(r => r.id === receiptId)).toBe(false);
    // The dispatch before it was the department's.
    const dispatch = s().undoInfo('TOOL', tool.id)!;
    expect(dispatch.movement.undo?.action).toBe('DISPATCH');
    expect(!dispatch.ok && dispatch.reason).toBe('NOT_OWN');

    const ready = s().tools.find(t => t.mode === 'STANDALONE' && t.state === 'READY_FOR_PICKUP');
    if (!ready) return;
    act(() => void s().completeDeliveryToDepartment('TOOL', ready.id, receiver));
    expect(s().tools.find(t => t.id === ready.id)!.state).toBe('IN_DEPARTMENT');
    act(() => void s().undoMovement('TOOL', ready.id, 'λάθος τμήμα'));
    const back = s().tools.find(t => t.id === ready.id)!;
    expect(back.state).toBe('READY_FOR_PICKUP');
    expect(back.sterileUntil).toBe(ready.sterileUntil);
  });

  it('does not undo a movement once the Set or instrument has moved on', () => {
    const s = asRole('ADMIN');
    const tool = s().tools.find(t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && !t.maxUses)!;
    act(() => void s().sendToSterilization('TOOL', tool.id));
    // Moved on without a movement of its own (e.g. a stage changed elsewhere).
    act(() => s().updateTool(tool.id, {state: 'IN_WASHING'}));
    const info = s().undoInfo('TOOL', tool.id);
    expect(!info || (!info.ok && info.reason === 'MOVED_ON')).toBe(true);
    expect(s().undoMovement('TOOL', tool.id, 'λάθος')).toBe(false);
  });

  it('lets Sterilization undo a stage of its own: washing, preparation, packaging', () => {
    const s = asRole('STERILIZATION');
    const tool = s().tools.find(t => t.mode === 'STANDALONE' && t.state === 'IN_DEPARTMENT' && !t.maxUses)!;
    const state = () => s().tools.find(t => t.id === tool.id)!.state;
    act(() => void s().sendToSterilization('TOOL', tool.id));
    act(() => void s().receiveAtSterilization('TOOL', tool.id, deliverer));
    const wash = () => {
      act(
        () =>
          void s().createProcessLoad({
            kind: 'WASHING',
            assetRefs: [{kind: 'TOOL', id: tool.id}],
            equipment: 'ΠΛΥΝΤΗΡΙΟ 1',
            cycleNumber: 'W-1',
            program: 'ΘΕΡΜΙΚΗ',
          }),
      );
      // «Ολοκλήρωση πλύσης»: only then does it move on.
      act(
        () =>
          void s().finishWashLoad(s().processLoads.find(l => l.kind === 'WASHING' && l.status === 'OPEN')!.id, {
            washResult: 'PASS',
          }),
      );
    };
    wash();
    const afterWash = state();
    expect(afterWash).not.toBe('IN_WASHING');
    const washed = s().undoInfo('TOOL', tool.id)!;
    expect(washed.ok && washed.movement.undo?.action).toBe('STAGE');
    const checkpointId = washed.movement.undo?.recordId;
    expect(s().workflowCheckpoints.some(c => c.id === checkpointId)).toBe(true);
    act(() => void s().undoMovement('TOOL', tool.id, 'λάθος φορτίο πλυντηρίου'));
    expect(state()).toBe('IN_WASHING');
    // The stage check stays recorded but no longer counts.
    expect(s().workflowCheckpoints.some(c => c.id === checkpointId)).toBe(false);

    wash();
    expect(state()).toBe('IN_PREPARATION');
    act(
      () => void s().recordPreparation('TOOL', tool.id, {toolIds: [tool.id], checkedToolIds: [tool.id], allOk: true}),
    );
    const prepared = s().undoInfo('TOOL', tool.id)!;
    expect(prepared.ok).toBe(true);
    const preparationId = prepared.movement.undo?.recordId;
    act(() => void s().undoMovement('TOOL', tool.id, 'λάθος Σετ'));
    expect(state()).toBe('IN_PREPARATION');
    expect(s().preparations.some(r => r.id === preparationId)).toBe(false);
  });

  it('takes an item loaded by mistake out of a running sterilizer load, but not its only item', () => {
    const s = asRole('STERILIZATION');
    // Two items waiting at the sterilizer: Sets or standalone instruments.
    const waiting = [
      ...s()
        .sets.filter(x => x.state === 'IN_STERILIZATION')
        .map(x => ({kind: 'SET' as const, id: x.id})),
      ...s()
        .tools.filter(t => t.mode === 'STANDALONE' && t.state === 'IN_STERILIZATION')
        .map(t => ({kind: 'TOOL' as const, id: t.id})),
    ];
    expect(waiting.length).toBeGreaterThanOrEqual(2);
    const [a, b] = waiting;
    let loadId = '';
    act(() => {
      loadId =
        s().createProcessLoad({
          kind: 'STERILIZATION',
          assetRefs: [a, b],
          equipment: 'ΚΛΙΒΑΝΟΣ 1',
          cycleNumber: 'S-9',
          program: '134°C',
          chemicalIndicatorResult: 'PASS',
        })?.id || '';
    });
    expect(s().processLoads.find(l => l.id === loadId)?.status).toBe('OPEN');
    expect(s().undoInfo(a.kind, a.id)?.movement.undo?.action).toBe('LOADING');
    act(() => void s().undoMovement(a.kind, a.id, 'λάθος κλίβανος'));
    expect(
      s()
        .processLoads.find(l => l.id === loadId)!
        .items.map(i => i.assetId),
    ).toEqual([b.id]);
    // The last item stays: the cycle is ended as failed instead.
    const last = s().undoInfo(b.kind, b.id)!;
    expect(!last.ok && last.reason).toBe('LAST_IN_LOAD');
  });

  it('lets the admin undo an older delivery that kept nothing, worked out from its wording; not Sterilization', () => {
    const admin = asRole('ADMIN');
    const delivered = (s: typeof admin) =>
      [...s().sets.map(x => ({kind: 'SET' as const, a: x})), ...s().tools.map(x => ({kind: 'TOOL' as const, a: x}))]
        .filter(({a}) => a.state === 'IN_DEPARTMENT')
        .map(({kind, a}) => ({kind, a, info: s().undoInfo(kind, a.id)}))
        .find(x => x.info?.snapshot.legacy && x.info.snapshot.action === 'DELIVERY');
    const found = delivered(admin)!;
    expect(found).toBeTruthy();
    expect(found.info!.ok).toBe(true);
    act(() => void admin().undoMovement(found.kind, found.a.id, 'παλιά λάθος παράδοση'));
    const list = found.kind === 'SET' ? admin().sets : admin().tools;
    expect(list.find(x => x.id === found.a.id)!.state).toBe('READY_FOR_PICKUP');

    // A Sterilization user does not undo an older movement.
    const ster = asRole('STERILIZATION');
    expect(delivered(ster)).toBeUndefined();
  });
});
