import {describe, expect, it} from 'vitest';
import {correctionOf, correctionText, usesLeftText, usesOnDay, usesShown} from '../usageHistory';
import {toolsExportTable, toolsGroupedExportTable} from '../assetExport';
import type {Movement, Tool} from '../../types/domain';

const tool = (extra: Partial<Tool>) =>
  ({
    id: 't1',
    barcode: 'T000001',
    code: 'K',
    name: 'NEEDLE',
    specialty: 'Γ',
    mode: 'STANDALONE',
    state: 'IN_DEPARTMENT',
    uses: 5,
    maxUses: 15,
    ...extra,
  }) as unknown as Tool;
const move = (at: string, status: string, asset = 'T000001 · NEEDLE') =>
  ({id: at + status, asset, assetKind: 'TOOL', from: '', to: '', status, at, by: ''}) as Movement;
const now = new Date(2026, 10, 4, 12).getTime();

describe('the uses of an instrument on a past day', () => {
  const movements = [
    move('01/10/2026 09:00', 'Δημιουργία φυσικού εργαλείου'),
    move('30/10/2026 10:00', 'Διόρθωση χρήσεων · 0 → 1 · Α'),
    move('02/11/2026 10:00', 'Διόρθωση χρήσεων · 1 → 3 · Α'),
    move('03/11/2026 10:00', 'Διόρθωση χρήσεων · 3 → 5 · Α'),
  ];
  const on = (day: string, tools = [tool({})]) => usesOnDay(tools, movements, day, now).byId.get('t1')!;
  it('takes the last correction up to the end of that day', () => {
    expect(on('2026-11-01').uses).toBe(1);
    expect(on('2026-11-02').uses).toBe(3);
  });
  it('takes the first correction\'s "before" when all came later, and today\'s uses when there are none', () => {
    expect(on('2026-10-15').uses).toBe(0);
    expect(usesOnDay([tool({id: 't9', barcode: 'T9'})], movements, '2026-11-01', now).byId.get('t9')!.uses).toBe(5);
  });
  it('says an instrument created later did not exist', () => {
    expect(on('2026-09-01').existed).toBe(false);
    expect(on('2026-10-15').existed).toBe(true);
  });
});

describe('ties and earlier barcodes', () => {
  it('keeps corrections of the same minute in order (movements are kept newest first)', () => {
    const newestFirst = [
      move('02/11/2026 10:00', 'Διόρθωση χρήσεων · 1 → 2 · Α'),
      move('02/11/2026 10:00', 'Διόρθωση χρήσεων · 0 → 1 · Α'),
    ];
    const t = [tool({uses: 2})];
    expect(usesOnDay(t, newestFirst, '2026-11-02', now).byId.get('t1')!.uses).toBe(2);
    expect(usesOnDay(t, newestFirst, '2026-11-01', now).byId.get('t1')!.uses).toBe(0);
  });
  it('counts the history under an earlier barcode', () => {
    const old = [
      move('30/10/2026 10:00', 'Διόρθωση χρήσεων · 0 → 1 · Α', 'T000009 · NEEDLE'),
      move('01/10/2026 09:00', 'Δημιουργία φυσικού εργαλείου', 'T000009 · NEEDLE'),
    ];
    const t = [tool({uses: 2, legacyBarcodes: ['T000009']})];
    expect(usesOnDay(t, old, '2026-11-01', now).byId.get('t1')!.uses).toBe(1);
    expect(usesOnDay(t, old, '2026-09-01', now).byId.get('t1')!.existed).toBe(false);
  });
});

describe('a batch of corrections saved in any order', () => {
  it('finds where a run of the same minute ended from its numbers', () => {
    const jumbled = [
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 10 → 11 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 11 → 12 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 0 → 1 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 5 → 6 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 1 → 2 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 2 → 3 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 3 → 4 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 4 → 5 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 6 → 7 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 7 → 8 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 8 → 9 · Α'),
      move('15/10/2026 11:56', 'Διόρθωση χρήσεων · 9 → 10 · Α'),
    ];
    expect(usesOnDay([tool({uses: 12})], jumbled, '2026-10-30', now).byId.get('t1')!.uses).toBe(12);
    expect(usesOnDay([tool({uses: 12})], jumbled, '2026-10-14', now).byId.get('t1')!.uses).toBe(0);
  });
});

describe('the exports on a day', () => {
  const onDay = {
    day: '2026-11-01',
    byId: new Map([
      ['t1', {uses: 1, existed: true}],
      ['t2', {uses: 0, existed: false}],
    ]),
  };
  const tools = [tool({}), tool({id: 't2', barcode: 'T000002'})];
  it('shows the uses and what was left on that day, and leaves out what did not exist', () => {
    const table = toolsExportTable(tools, 'Εργαλεία', onDay);
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0][table.headers.indexOf('Χρήσεις')]).toBe(1);
    expect(table.rows[0][table.headers.indexOf('Υπόλοιπο')]).toBe(14);
    expect(table.title).toContain('1/11/2026');
    expect(table.totals).toHaveLength(table.headers.length);
  });
  it('does the same for the grouped list', () => {
    const table = toolsGroupedExportTable(tools, 'Εργαλεία', 3, onDay);
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0][table.headers.indexOf('Χρήσεις που έγιναν')]).toBe(1);
    expect(table.rows[0][table.headers.indexOf('Υπόλοιπο ανά τεμάχιο')]).toBe('14');
    expect(table.title).toContain('1/11/2026');
  });
});

describe('the uses written as what is left', () => {
  it('writes what is left and the uses made, with what they were before a correction', () => {
    expect(usesLeftText(8, 10)).toBe('Χρήσεις 8/10 - Υπόλοιπο 2');
    expect(correctionText(6, 7, 10, 'Διόρθωση χρήσεων')).toBe(
      'Διόρθωση χρήσεων · Χρήσεις 7/10 - Υπόλοιπο 3 (πριν 6/10)',
    );
    expect(correctionText(6, 7, undefined, 'Διόρθωση χρήσεων')).toBe('Διόρθωση χρήσεων · 6 → 7');
  });
  it('reads back the uses from a correction, from a send with what is left (one use), and from the older form', () => {
    expect(correctionOf('Διόρθωση χρήσεων · Υπόλοιπο 3 · χρήσεις 7/10 (πριν 6/10) · Α')).toEqual({from: 6, to: 7});
    expect(correctionOf('Αποστολή προς αποστείρωση · καταγραφή χρήσης · Υπόλοιπο 2 · χρήσεις 8/10')).toEqual({
      from: 7,
      to: 8,
    });
    expect(correctionOf('Διόρθωση χρήσεων · 6 → 7 · Α')).toEqual({from: 6, to: 7});
    expect(correctionOf('Αποστολή')).toBeUndefined();
    // A limit lowered under the uses already made: what is left reads below zero.
    expect(correctionText(8, 4, 3, 'Διόρθωση χρήσεων')).toBe('Διόρθωση χρήσεων · Χρήσεις 4/3 - Υπόλοιπο -1 (πριν 8/3)');
    expect(correctionOf('Διόρθωση χρήσεων · Υπόλοιπο -1 · χρήσεις 4/3 (πριν 8/3)')).toEqual({from: 8, to: 4});
    expect(correctionOf('Διόρθωση χρήσεων · Χρήσεις 4/3 - Υπόλοιπο -1 (πριν 8/3) · Α')).toEqual({from: 8, to: 4});
    expect(correctionOf('Αποστολή προς αποστείρωση · Χρήσεις 8/10 - Υπόλοιπο 2 · Α')).toEqual({from: 7, to: 8});
  });
  it('shows the uses made first and what is left, however they were written', () => {
    expect(usesShown('καταγραφή χρήσης · Υπόλοιπο 2 · χρήσεις 8/10')).toBe('Χρήσεις 8/10 - Υπόλοιπο 2');
    expect(usesShown('Χρήσεις 8/10 - Υπόλοιπο 2')).toBe('Χρήσεις 8/10 - Υπόλοιπο 2');
    expect(usesShown('−1 χρήση σε 1 εργαλείο')).toBe('−1 χρήση σε 1 εργαλείο');
  });
  it('places the uses on a past day from the sends written with what is left', () => {
    const movements = [
      move('30/11/2026 12:00', 'Αποστολή προς αποστείρωση · καταγραφή χρήσης · Υπόλοιπο 3 · χρήσεις 7/10 · Α'),
      move('01/12/2026 12:00', 'Αποστολή προς αποστείρωση · καταγραφή χρήσης · Υπόλοιπο 2 · χρήσεις 8/10 · Α'),
    ];
    const at = (day: string) =>
      usesOnDay([tool({uses: 8, maxUses: 10})], movements, day, new Date(2026, 11, 3, 12).getTime()).byId.get('t1')!
        .uses;
    expect(at('2026-11-29')).toBe(6);
    expect(at('2026-11-30')).toBe(7);
    expect(at('2026-12-01')).toBe(8);
  });
  it('takes the uses a send says it took (clips), and leaves out a send that was undone', () => {
    expect(
      correctionOf('Ηλεκτρονική αποστολή · Α · −3 χρήσεις (clips) · T000001 · Υπόλοιπο 12 · χρήσεις 8/20'),
    ).toEqual({
      from: 5,
      to: 8,
    });
    const sent = move('30/11/2026 12:00', 'Αποστολή προς αποστείρωση · Υπόλοιπο 2 · χρήσεις 8/10 · Α');
    const undo = {...move('30/11/2026 12:05', 'Αναίρεση αποστολής'), undoes: sent.id} as Movement;
    const day = usesOnDay([tool({uses: 7, maxUses: 10})], [undo, sent], '2026-12-01', new Date(2026, 11, 3).getTime());
    expect(day.byId.get('t1')!.uses).toBe(7);
  });
  it('counts the uses a Set send took from its instruments, from what it kept of them before', () => {
    const own = move('30/11/2026 12:00', 'Αποστολή προς αποστείρωση · Υπόλοιπο 3 · χρήσεις 7/10 · Α');
    const setSend = {
      ...move(
        '01/12/2026 12:00',
        'Ηλεκτρονική αποστολή · Α · −1 χρήση σε 1 εργαλείο · χωρίς χρήση: T000002',
        'S1 · SET',
      ),
      assetKind: 'SET',
      undo: {
        action: 'DISPATCH',
        kind: 'SET',
        id: 's1',
        after: 'PENDING_STERILIZATION',
        usesCounted: true,
        assets: [
          {kind: 'TOOL', id: 't1', before: {uses: 7}},
          {kind: 'TOOL', id: 't2', before: {uses: 4}},
        ],
      },
    } as Movement;
    const tools = [tool({uses: 8, maxUses: 10}), tool({id: 't2', barcode: 'T000002', uses: 4, maxUses: 10})];
    const at = (day: string) => usesOnDay(tools, [setSend, own], day, new Date(2026, 11, 3, 12).getTime()).byId;
    expect(at('2026-11-30').get('t1')!.uses).toBe(7);
    expect(at('2026-12-01').get('t1')!.uses).toBe(8);
    expect(at('2026-12-01').get('t2')!.uses).toBe(4);
    expect(at('2026-11-30').get('t2')!.uses).toBe(4);
  });
  it('counts a Set send by the instruments it counted then, under any barcode they had', () => {
    const undo = (assets: Array<{id: string; uses: number}>, took?: Record<string, number>) => ({
      action: 'DISPATCH',
      kind: 'SET',
      id: 's1',
      after: 'PENDING_STERILIZATION',
      usesCounted: true,
      ...(took ? {took} : {}),
      assets: assets.map(a => ({kind: 'TOOL', id: a.id, before: {uses: a.uses}})),
    });
    const sent = (status: string, u: ReturnType<typeof undo>) =>
      ({...move('01/12/2026 12:00', status, 'S1 · SET'), assetKind: 'SET', undo: u}) as Movement;
    const now3 = new Date(2026, 11, 3, 12).getTime();
    // Kept with the send: only the instrument counted then took a use, though the other has a limit now.
    const kept = sent(
      'Ηλεκτρονική αποστολή · Α',
      undo(
        [
          {id: 't1', uses: 5},
          {id: 't2', uses: 0},
        ],
        {t1: 1},
      ),
    );
    const tools = [tool({uses: 6}), tool({id: 't2', barcode: 'T000002', uses: 0, maxUses: 10})];
    expect(usesOnDay(tools, [kept], '2026-12-01', now3).byId.get('t1')!.uses).toBe(6);
    expect(usesOnDay(tools, [kept], '2026-11-30', now3).byId.get('t1')!.uses).toBe(5);
    expect(usesOnDay(tools, [kept], '2026-11-30', now3).byId.get('t2')!.uses).toBe(0);
    // An older send names the instrument by the barcode it had then.
    const old = sent('Ηλεκτρονική αποστολή · Α · −3 χρήσεις (clips) · T1', undo([{id: 't1', uses: 5}]));
    const relabelled = [tool({barcode: 'T2', legacyBarcodes: ['T1'], uses: 8})];
    expect(usesOnDay(relabelled, [old], '2026-11-30', now3).byId.get('t1')!.uses).toBe(5);
    expect(usesOnDay(relabelled, [old], '2026-12-01', now3).byId.get('t1')!.uses).toBe(8);
  });
  it('reads an instrument send from what it kept, also one counted with a wear check', () => {
    const own = move('30/11/2026 12:00', 'Αποστολή προς αποστείρωση · Υπόλοιπο 3 · χρήσεις 7/10 · Α');
    const worn = {
      ...move('01/12/2026 12:00', 'Ηλεκτρονική αποστολή · Α · −1 χρήση σε 1 εργαλείο'),
      undo: {
        action: 'DISPATCH',
        kind: 'TOOL',
        id: 't1',
        after: 'PENDING_STERILIZATION',
        usesCounted: true,
        took: {t1: 1},
        assets: [{kind: 'TOOL', id: 't1', before: {uses: 7}}],
      },
    } as Movement;
    const tools = [tool({uses: 8, maxUses: undefined, wearCheck: true})];
    const at = (day: string) =>
      usesOnDay(tools, [worn, own], day, new Date(2026, 11, 3, 12).getTime()).byId.get('t1')!.uses;
    expect(at('2026-11-30')).toBe(7);
    expect(at('2026-12-01')).toBe(8);
  });
});
