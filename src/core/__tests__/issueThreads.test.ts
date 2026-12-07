import {describe, expect, it} from 'vitest';
import {issueThreads, threadCount} from '../issueThreads';
import type {Issue} from '../../types/domain';

const report = (id: string, asset: string, created: string, status: Issue['status'] = 'OPEN'): Issue => ({
  id,
  asset,
  type: 'Βλάβη',
  status,
  created,
  department: 'Χειρουργείο',
  note: id,
});

describe('reports of one instrument as one thread', () => {
  const list = [
    report('a1', 'T000001 · Ψαλίδι', '04/12/2026 09:00'),
    report('b1', 'T000002 · Λαβίδα', '05/12/2026 10:00'),
    report('a2', 'T000001 · Ψαλίδι', '07/12/2026 16:22'),
    report('a3', 'T000001 · Ψαλίδι', '01/12/2026 08:00', 'RESOLVED'),
  ];

  it('heads each thread with the newest report, the earlier ones after it, newest first', () => {
    const threads = issueThreads(list);
    expect(threads.map(t => t.head.id)).toEqual(['a2', 'b1']);
    expect(threads[0].earlier.map(i => i.id)).toEqual(['a1', 'a3']);
    expect(threads[1].earlier).toEqual([]);
  });

  it('counts instruments and Sets, not reports', () => {
    expect(threadCount(list)).toBe(2);
    expect(threadCount(list.filter(i => i.status === 'OPEN'))).toBe(2);
    expect(threadCount([])).toBe(0);
  });
});
