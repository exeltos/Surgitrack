import type {AssetKind, Movement, SetAsset, Tool} from '../types/domain';
import {correctionKind, movementKindOf} from './movementText';
import {movementStamp} from './movementTime';

/** One Set's or instrument's uses given back: what they are, what they become. */
export type UsesRefund = {
  kind: AssetKind;
  id: string;
  barcode: string;
  name: string;
  before: number;
  after: number;
  limit?: number;
};

const barcodeOf = (asset: string) => asset.split(' · ')[0].trim().toUpperCase();

/**
 * The uses a return to the department gives back: those the send that opened the item's round counted (from its
 * instruments, and the Set's own when it has a limit). The item goes back as it was before that send, unused. None
 * when the round's send counted no uses, was undone, or the round already ended (delivered, or put back before).
 */
export function roundUsesRefund(
  kind: AssetKind,
  id: string,
  sets: readonly SetAsset[],
  tools: readonly Tool[],
  movements: readonly Movement[],
): UsesRefund[] {
  const asset = kind === 'SET' ? sets.find(s => s.id === id) : tools.find(t => t.id === id);
  if (!asset) return [];
  const barcode = asset.barcode.toUpperCase();
  const undone = new Set(movements.map(m => m.undoes).filter(Boolean));
  const newestFirst = movements
    .map((m, i) => ({m, i, stamp: movementStamp(m.at) || 0}))
    .sort((a, b) => b.stamp - a.stamp || a.i - b.i)
    .map(x => x.m);
  let send: Movement | undefined;
  for (const m of newestFirst) {
    if (barcodeOf(m.asset) !== barcode || m.undoes || undone.has(m.id)) continue;
    if (m.undo?.action === 'DISPATCH') {
      send = m;
      break;
    }
    // Delivered, or already put back in the department: this round's uses are settled.
    if (movementKindOf(m.status) === 'DELIVERY') return [];
    if (correctionKind(m) === 'RETURN' && /^Επιστροφή στο τμήμα/.test(m.status)) return [];
  }
  if (!send?.undo || !send.undo.usesCounted || send.undo.legacy) return [];
  const refunds: UsesRefund[] = [];
  for (const [toolId, took] of Object.entries(send.undo.took || {})) {
    const tool = tools.find(t => t.id === toolId);
    if (!tool || !took || tool.state === 'RETIRED') continue;
    const before = tool.uses || 0;
    const after = Math.max(0, before - took);
    if (after !== before)
      refunds.push({
        kind: 'TOOL',
        id: tool.id,
        barcode: tool.barcode,
        name: tool.name,
        before,
        after,
        limit: tool.maxUses,
      });
  }
  const set = kind === 'SET' ? sets.find(s => s.id === id) : undefined;
  const setCounted = send.undo.assets.some(a => a.kind === 'SET' && a.id === id && typeof a.before.uses === 'number');
  if (set?.maxUses && setCounted && (set.uses || 0) > 0)
    refunds.push({
      kind: 'SET',
      id: set.id,
      barcode: set.barcode,
      name: set.name,
      before: set.uses || 0,
      after: (set.uses || 0) - 1,
      limit: set.maxUses,
    });
  return refunds;
}
