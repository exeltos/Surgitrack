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

describe('instrument lives', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'DEPARTMENT');
  });

  it('needs a patient code, takes one life per dispatch and takes the tool out of use at zero', () => {
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const tool = result.current.tools.find(t => t.maxUses && t.mode !== 'SET_MEMBER' && t.uses < t.maxUses)!;
    expect(tool).toBeTruthy();

    act(() => result.current.sendToSterilization('TOOL', tool.id));
    expect(result.current.tools.find(t => t.id === tool.id)!.uses).toBe(tool.uses);

    const left = tool.maxUses! - tool.uses;
    for (let i = 0; i < left; i++) act(() => result.current.sendToSterilization('TOOL', tool.id, 'PT-1'));

    expect(result.current.tools.some(t => t.id === tool.id)).toBe(false);
    const retired = result.current.retiredTools.find(t => t.id === tool.id)!;
    expect(retired.state).toBe('RETIRED');
    expect(retired.uses).toBe(tool.maxUses);
    expect(retired.retiredReason).toBe('Συμπλήρωση ορίου χρήσεων');

    act(() => result.current.acknowledgeOutOfUse(tool.id));
    expect(result.current.retiredTools.find(t => t.id === tool.id)!.retiredNoticeSeenAt).toBeTruthy();
  });

  it('takes a Set member that reaches its limit out of the Set as well as out of use', () => {
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const set = result.current.sets.find(
      s =>
        s.state === 'IN_DEPARTMENT' &&
        result.current.tools.some(t => t.setId === s.id && t.state !== 'RETIRED' && !t.maxUses),
    )!;
    const member = result.current.tools.find(t => t.setId === set.id && t.state !== 'RETIRED' && !t.maxUses)!;
    act(() => result.current.configureUsageLimit('TOOL', member.id, member.uses + 1));
    expect(result.current.tools.find(t => t.id === member.id)!.maxUses).toBe(member.uses + 1);
    act(() => result.current.sendToSterilization('SET', set.id, 'PT-1'));

    const retired = result.current.retiredTools.find(t => t.id === member.id)!;
    expect(retired.state).toBe('RETIRED');
    expect(retired.setId).toBeUndefined();
    expect(retired.mode).toBe('STANDALONE');
  });

  it('sends an instrument marked not used without taking a life, and without asking for a patient code', () => {
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const tool = result.current.tools.find(
      t => t.maxUses && t.mode !== 'SET_MEMBER' && t.uses < t.maxUses && t.state === 'IN_DEPARTMENT',
    )!;
    expect(tool).toBeTruthy();
    let sent = false;
    act(() => {
      sent = result.current.sendToSterilization('TOOL', tool.id, undefined, undefined, [tool.id]);
    });
    expect(sent).toBe(true);
    const after = result.current.tools.find(t => t.id === tool.id)!;
    expect(after.uses).toBe(tool.uses);
    expect(after.state).toBe('PENDING_STERILIZATION');
  });

  it('sends an item back unused (opened by mistake, or expired): no patient, no use, and the reason in the history', () => {
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const tool = result.current.tools.find(
      t => t.maxUses && t.mode !== 'SET_MEMBER' && t.uses < t.maxUses && t.state === 'IN_DEPARTMENT',
    )!;
    const set = result.current.sets.find(
      s => s.state === 'IN_DEPARTMENT' && result.current.tools.some(t => t.setId === s.id && t.maxUses),
    )!;
    const members = result.current.tools.filter(t => t.setId === set.id).map(t => [t.id, t.uses] as const);
    let sent = [false, false];
    act(() => {
      sent = [
        result.current.sendToSterilization(
          'TOOL',
          tool.id,
          'PT-9',
          undefined,
          [],
          {},
          false,
          'Επαναποστείρωση λόγω λήξης',
        ),
        result.current.sendToSterilization(
          'SET',
          set.id,
          undefined,
          undefined,
          [],
          {},
          false,
          'Ανοίχθηκε, δεν χρησιμοποιήθηκε',
        ),
      ];
    });
    expect(sent).toEqual([true, true]);
    const after = result.current.tools.find(t => t.id === tool.id)!;
    expect(after.uses).toBe(tool.uses);
    expect(after.state).toBe('PENDING_STERILIZATION');
    for (const [id, uses] of members) expect(result.current.tools.find(t => t.id === id)!.uses).toBe(uses);
    expect(result.current.sets.find(s => s.id === set.id)!.uses || 0).toBe(set.uses || 0);
    const [setSend, toolSend] = result.current.movements;
    expect(toolSend.status).toContain('Επαναποστείρωση λόγω λήξης · χωρίς χρήση');
    expect(toolSend.patientCode).toBeUndefined();
    expect(setSend.status).toContain('Ανοίχθηκε, δεν χρησιμοποιήθηκε · χωρίς χρήση');
    expect(setSend.status).not.toMatch(/−\d+ χρήση/);
  });

  it('takes as many uses as clips from an instrument used several times in one operation, one from any other', () => {
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const [clipper, other] = result.current.tools.filter(
      t => t.maxUses && t.mode !== 'SET_MEMBER' && t.state === 'IN_DEPARTMENT',
    );
    expect(clipper && other).toBeTruthy();
    act(() => result.current.updateTool(clipper.id, {maxUses: clipper.uses + 20, multiUse: true}));
    expect(result.current.tools.find(t => t.id === clipper.id)!.multiUse).toBe(true);

    act(() => {
      result.current.sendToSterilization('TOOL', clipper.id, 'PT-1', undefined, [], {[clipper.id]: 12});
      result.current.sendToSterilization('TOOL', other.id, 'PT-1', undefined, [], {[other.id]: 12});
    });
    expect(result.current.tools.find(t => t.id === clipper.id)!.uses).toBe(clipper.uses + 12);
    expect(result.current.tools.find(t => t.id === other.id)!.uses).toBe(other.uses + 1);
    expect(
      result.current.movements.some(
        m => m.asset.startsWith(clipper.barcode) && m.status.includes('−12 χρήσεις (clips)'),
      ),
    ).toBe(true);
  });

  it('lets Sterilization record the use of an item the department brought without sending it', () => {
    sessionStorage.setItem('surgitrack-demo-role', 'STERILIZATION');
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const tool = result.current.tools.find(
      t => t.maxUses && t.mode !== 'SET_MEMBER' && t.state === 'IN_DEPARTMENT' && t.uses + 1 < t.maxUses,
    )!;
    expect(tool).toBeTruthy();
    let sent = false;
    act(() => {
      sent = result.current.sendToSterilization('TOOL', tool.id, 'PT-9', undefined, [], {}, true);
    });
    expect(sent).toBe(true);
    const after = result.current.tools.find(t => t.id === tool.id)!;
    expect(after.uses).toBe(tool.uses + 1);
    expect(after.state).toBe('PENDING_STERILIZATION');
    const move = result.current.movements.find(m => m.asset.startsWith(tool.barcode))!;
    expect(move.status).toMatch(/^Αποστολή προς αποστείρωση · χωρίς ηλεκτρονική αποστολή από το τμήμα/);
    expect(move.patientCode).toBe('PT-9');
  });

  it('keeps lives read-only for users without the usage permission', () => {
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const tool = result.current.tools.find(t => t.maxUses)!;
    act(() => result.current.updateTool(tool.id, {maxUses: 999}));
    expect(result.current.tools.find(t => t.id === tool.id)!.maxUses).toBe(tool.maxUses);
  });

  it('lets a usage-limit manager correct the uses by one, recorded, and nobody else', () => {
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const tool = result.current.tools.find(t => t.maxUses && t.uses > 0 && t.state !== 'RETIRED')!;
    act(() => result.current.correctUses('TOOL', tool.id, -1));
    expect(result.current.tools.find(t => t.id === tool.id)!.uses).toBe(tool.uses);

    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
    const admin = renderHook(() => useSurgi(), {wrapper}).result;
    act(() => admin.current.correctUses('TOOL', tool.id, -1));
    expect(admin.current.tools.find(t => t.id === tool.id)!.uses).toBe(tool.uses - 1);
    const limit = tool.maxUses!;
    expect(admin.current.movements[0].status).toContain(
      `Διόρθωση χρήσεων · Χρήσεις ${tool.uses - 1}/${limit} - Υπόλοιπο ${limit - tool.uses + 1} (πριν ${tool.uses}/${limit})`,
    );
  });

  it('counts the uses of an instrument with a wear check without a limit, never takes it out of use, and lets the admin add uses', () => {
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
    const {result} = renderHook(() => useSurgi(), {wrapper});
    const tool = result.current.tools.find(t => !t.maxUses && t.mode !== 'SET_MEMBER' && t.state === 'IN_DEPARTMENT')!;
    expect(tool).toBeTruthy();
    // Set to a wear check (no limit): the uses may now be added by hand, with no upper limit.
    act(() => result.current.configureUsageLimit('TOOL', tool.id, undefined, true));
    expect(result.current.tools.find(t => t.id === tool.id)!.wearCheck).toBe(true);
    act(() => result.current.recordUsage('TOOL', tool.id, {uses: 120}));
    expect(result.current.tools.find(t => t.id === tool.id)!.uses).toBe(120);

    // A use is counted on dispatch (with a patient code), and the instrument stays in use however high it goes.
    expect(result.current.sendToSterilization('TOOL', tool.id)).toBe(false);
    act(() => {
      result.current.sendToSterilization('TOOL', tool.id, 'PT-9');
    });
    const after = result.current.tools.find(t => t.id === tool.id)!;
    expect(after.uses).toBe(121);
    expect(after.state).toBe('PENDING_STERILIZATION');
    expect(result.current.retiredTools.some(t => t.id === tool.id)).toBe(false);

    // A limit replaces the wear check.
    act(() => result.current.configureUsageLimit('TOOL', tool.id, 200, true));
    const limited = result.current.tools.find(t => t.id === tool.id)!;
    expect(limited.maxUses).toBe(200);
    expect(limited.wearCheck).toBeUndefined();
  });
});
