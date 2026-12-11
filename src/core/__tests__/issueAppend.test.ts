import {describe, expect, it} from 'vitest';
import {withReport} from '../issueAppend';
import type {Issue} from '../../types/domain';

const issue = (over: Partial<Issue>): Issue => ({
  id: 'i1',
  asset: 'T014106 · ΛΑΒΙΔΑ',
  type: 'Βλάβη',
  status: 'OPEN',
  created: '08/12/2026 08:54',
  department: 'ΑΙΘΟΥΣΑ',
  note: 'Καρτέλα Εργαλείου: ΕΣΠΑΣΕ',
  ...over,
});

describe('a new report of an item with one already open', () => {
  it('is written into the open one, with when, who and its type when it differs', () => {
    const list = [issue({})];
    const next = withReport(
      list,
      issue({id: 'i2', type: 'Φθορά', created: '08/12/2026 08:55', note: 'Καρτέλα Εργαλείου: Στραβό'}),
      'Μαρία Π.',
    );
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({id: 'i1', type: 'Βλάβη', additions: 1});
    expect(next[0].note).toBe(
      'Καρτέλα Εργαλείου: ΕΣΠΑΣΕ · Συμπλήρωση 08/12/2026 08:55 · Μαρία Π.: [Φθορά] Καρτέλα Εργαλείου: Στραβό',
    );
  });
  it('opens a new one when the earlier is closed, or is only the item’s Service trip', () => {
    expect(withReport([issue({status: 'RESOLVED'})], issue({id: 'i2'}))).toHaveLength(2);
    expect(withReport([issue({type: 'Service'})], issue({id: 'i2'}))).toHaveLength(2);
    expect(withReport([issue({asset: 'T000001 · ΑΛΛΟ'})], issue({id: 'i2'}))).toHaveLength(2);
  });
});
