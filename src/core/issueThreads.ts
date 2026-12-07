import type {Issue} from '../types/domain';
import {parseDisplayDate} from './displayDate';

/** The instrument or Set a report is about: the barcode that opens its label. */
export const issueItem = (issue: Issue) => issue.asset.split(' ')[0];

const time = (issue: Issue) => parseDisplayDate(issue.created)?.getTime() ?? 0;

/**
 * The reports of one instrument or Set read as one thread: its newest report heads the row and the earlier ones
 * follow, newest first, instead of one row each. Threads keep the order in which their first report was listed.
 */
export function issueThreads(list: Issue[]): {head: Issue; earlier: Issue[]}[] {
  const byItem = new Map<string, Issue[]>();
  for (const issue of list) {
    const key = issueItem(issue);
    byItem.set(key, [...(byItem.get(key) || []), issue]);
  }
  return [...byItem.values()].map(reports => {
    const [head, ...earlier] = [...reports].sort((a, b) => time(b) - time(a));
    return {head, earlier};
  });
}

/** How many instruments and Sets the reports are about: the list shows one row for each. */
export const threadCount = (list: Issue[]) => new Set(list.map(issueItem)).size;
