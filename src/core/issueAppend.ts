import type {Issue} from '../types/domain';

const barcodeOf = (asset: string) => asset.split(' ')[0];

/**
 * The open report a new one of the same Set or instrument joins. A «Service» record is the item's trip for repair,
 * not a report, so a new problem never joins it.
 */
export const openReportOf = (list: readonly Issue[], asset: string) =>
  list.find(i => i.status === 'OPEN' && i.type !== 'Service' && barcodeOf(i.asset) === barcodeOf(asset));

/**
 * Adds a new report, or, when the item already has one open, writes it into that one as an addition (when, who,
 * what; its type too when it differs, its photos with the others). One open report per item, one assessment for
 * it: nothing is lost, and the history does not count the same fault twice.
 */
export function withReport(list: Issue[], draft: Issue, by?: string): Issue[] {
  const open = openReportOf(list, draft.asset);
  if (!open) return [draft, ...list];
  const addition = `Συμπλήρωση ${draft.created}${by ? ` · ${by}` : ''}: ${
    draft.type === open.type ? '' : `[${draft.type}] `
  }${draft.note}`;
  const photos = [...(open.photos || []), ...(draft.photos || [])];
  return list.map(i =>
    i === open
      ? {
          ...i,
          note: `${i.note} · ${addition}`,
          photos: photos.length ? photos : i.photos,
          additions: (i.additions || 0) + 1,
        }
      : i,
  );
}
