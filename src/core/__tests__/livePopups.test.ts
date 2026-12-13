import {describe, expect, it} from 'vitest';
import {livePopups, popupCards, type LivePopupInput} from '../livePopups';
import type {Issue, ProcessLoadRecord, SetAsset, Tool} from '../../types/domain';
import type {ExpiryEntry} from '../sterileExpiry';

const set = (id: string, department: string, state: SetAsset['state']) =>
  ({id, barcode: id.toUpperCase(), name: `ΣΕΤ ${id}`, department, state, expected: 1}) as SetAsset;
const tool = (id: string, department: string, state: Tool['state']) =>
  ({id, barcode: id.toUpperCase(), name: `ΨΑΛΙΔΙ ${id}`, department, state, mode: 'STANDALONE'}) as Tool;
const exp = (id: string, state: ExpiryEntry['state'], daysLeft: number, assetState = 'IN_DEPARTMENT') =>
  ({
    id,
    barcode: id.toUpperCase(),
    name: id,
    kind: 'SET',
    state,
    daysLeft,
    assetState,
    sterileUntil: '2026-12-20',
  }) as ExpiryEntry;

const base: LivePopupInput = {
  role: 'DEPARTMENT',
  department: 'ORL',
  userName: 'Μαρία',
  sets: [set('s1', 'ORL', 'READY_FOR_PICKUP'), set('s2', 'EYE', 'READY_FOR_PICKUP'), set('s3', 'ORL', 'IN_DEPARTMENT')],
  tools: [],
  expiry: [exp('s3', 'EXPIRING', 5), exp('s1', 'EXPIRING', 20)],
  issues: [],
  processLoads: [],
  dispatches: new Map(),
  accessRequests: 0,
};
const keys = (input: LivePopupInput) => livePopups(input).map(p => p.key);

describe('corner popups', () => {
  it('department: its own ready items and what expires within 7 days', () => {
    expect(keys(base)).toEqual(['ready:s1', 'expiring:s3:2026-12-20']);
    const p = livePopups(base)[1];
    expect(p.title.el).toBe('Λήγει σε 5 ημέρες');
    expect(p.action?.to).toBe('/expiry');
  });

  it('department: an expired Set in the department is a danger', () => {
    const p = livePopups({...base, expiry: [exp('s3', 'EXPIRED', -2)]}).find(x => x.key.startsWith('expired'));
    expect(p?.tone).toBe('danger');
  });

  it('sterilization: new dispatches, failed cycles and issues reported by others', () => {
    const input: LivePopupInput = {
      ...base,
      role: 'STERILIZATION',
      sets: [set('s1', 'ORL', 'PENDING_STERILIZATION')],
      tools: [tool('t1', 'ORL', 'PENDING_STERILIZATION')],
      expiry: [],
      issues: [
        {id: 'i1', status: 'OPEN', type: 'Φθορά', asset: 'T1', department: 'ORL', reportedBy: 'Νίκος'} as Issue,
        {id: 'i2', status: 'OPEN', type: 'Άλλο', asset: 'T2', department: 'ORL', reportedBy: 'Μαρία'} as Issue,
      ],
      processLoads: [
        {id: 'l1', status: 'FAILED', equipment: 'Κλίβανος 1', cycleNumber: 'A3', items: [{}, {}]} as ProcessLoadRecord,
      ],
      dispatches: new Map([['S1', {by: 'Νίκος', at: '13/12/2026 12:52', department: 'Χειρουργείο'}]]),
    };
    const all = livePopups(input);
    expect(all.map(p => p.key)).toEqual(['pending:s1:13/12/2026 12:52', 'pending:t1:', 'issue:i1', 'failed:l1']);
    const cards = popupCards(all.filter(p => p.key.startsWith('pending')));
    expect(cards).toHaveLength(2);
    expect(cards.map(c => c.text.el)).toContain('Χειρουργείο · S1 · ΣΕΤ s1\nΈστειλε: Νίκος');
  });

  it('one department sending several things at once is one card', () => {
    const p = (id: string, kind: 'SET' | 'TOOL') => ({
      key: id,
      tone: 'ok' as const,
      title: {el: 'Νέα αποστολή για παραλαβή', en: ''},
      text: {el: id, en: id},
      dispatchFrom: 'Χειρουργείο',
      kind,
    });
    const cards = popupCards([p('a', 'SET'), p('b', 'SET'), p('c', 'TOOL')]);
    expect(cards).toHaveLength(1);
    expect(cards[0].text.el).toBe('Χειρουργείο · 2 Σετ, 1 εργαλείο');
  });

  it('admin: failed cycles, losses and new access requests', () => {
    const input: LivePopupInput = {
      ...base,
      role: 'ADMIN',
      sets: [],
      expiry: [],
      issues: [{id: 'i1', status: 'OPEN', type: 'Απώλεια', asset: 'T1', department: 'ORL'} as Issue],
      processLoads: [
        {id: 'l1', status: 'FAILED', equipment: 'K', cycleNumber: '1', items: []} as unknown as ProcessLoadRecord,
      ],
      accessRequests: 2,
    };
    expect(keys(input)).toEqual(['failed:l1', 'issue:i1', 'access:1', 'access:2']);
    expect(popupCards(livePopups(input).filter(p => p.key.startsWith('access')))).toHaveLength(1);
  });

  it('a viewer gets no popups', () => {
    expect(keys({...base, role: 'VIEWER'})).toEqual([]);
  });
});
