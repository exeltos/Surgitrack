import {describe, expect, it} from 'vitest';
import {ISSUE_TYPES, issueType} from '../issueTypes';
import {replacementItems} from '../replacements';
import {tableFromRow} from '../../data/cloud/cloudTables';
import type {Issue, SetAsset, Tool} from '../../types/domain';

describe('issue types', () => {
  it('reads the older names as the common type', () => {
    expect(issueType('Βλάβη / μη λειτουργικό')).toBe('Βλάβη');
    expect(issueType('Κατεστραμμένο')).toBe('Βλάβη');
    expect(issueType('Βλάβη / Service')).toBe('Service');
    expect(issueType('Έλλειψη σύνθεσης')).toBe('Έλλειψη');
    expect(issueType('Άλλο πρόβλημα')).toBe('Άλλο');
    for (const type of ISSUE_TYPES) expect(issueType(type)).toBe(type);
  });

  it('reads a report saved with an older name as the common type', () => {
    const row = {id: 'i1', asset: 'T1 · X', type: 'Βλάβη / μη λειτουργικό', status: 'OPEN', note: ''};
    expect(tableFromRow('issues', row).type).toBe('Βλάβη');
  });

  it('lists an instrument reported «Βλάβη / μη λειτουργικό» among the damaged ones to replace', () => {
    const tool = {
      id: '1',
      barcode: 'T1',
      code: 'BH110R',
      name: 'ΛΑΒΙΔΑ',
      specialty: '',
      mode: 'SET_MEMBER',
      state: 'IN_DEPARTMENT',
      uses: 0,
      sterilizations: 0,
      setId: 's1',
    } as Tool;
    const issue = {
      id: 'i',
      asset: 'T1 · ΛΑΒΙΔΑ',
      type: 'Βλάβη / μη λειτουργικό',
      status: 'OPEN',
      created: '01/12/2026',
      department: 'Χειρουργείο',
      note: '',
    } as Issue;
    const [item] = replacementItems({
      tools: [tool],
      retiredTools: [],
      sets: [{id: 's1', barcode: 'S1', name: 'ΒΑΣΙΚΟ', department: 'Χειρουργείο'} as SetAsset],
      issues: [issue],
      movements: [],
      purchaseOrders: [],
    });
    expect(item.reason).toBe('DAMAGED');
    expect(item.issueTypes).toEqual(['Βλάβη']);
  });
});
