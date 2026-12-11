import {
  latestUndoable,
  takeSnapshot,
  membersUnchanged,
  restoreFields,
  undoPermission,
  type UndoRefusal,
  type UndoSnapshot,
} from '../../core/movementUndo';
import {legacySnapshot} from '../../core/legacyUndo';
import {returnTargets, type ReturnRefusal, type ReturnTarget, type ReturnTargetId} from '../../core/stageReturn';
import {workflowStageState} from '../../core/workflow';
import {roundUsesRefund, type UsesRefund} from '../../core/usesRefund';
import {correctionText} from '../../core/usageHistory';
import {uniqueStamp} from '../helpers';
import type {AssetKind, AssetState, Movement} from '../../types/domain';
import {tr} from '../../i18n';
import type {useSurgiSession} from './useSurgiSession';
import type {useSurgiRecords} from './useSurgiRecords';
import type {useSurgiHelpers} from './useSurgiHelpers';

/** The movement to undo and what it changed (kept, or worked out for an older one), and whether this person may. */
export type UndoInfo = {movement: Movement; snapshot: UndoSnapshot} & ({ok: true} | {ok: false; reason: UndoRefusal});

/** Where an item may be put back to by hand, or why it may not (nothing: not for this person or this item). */
export type StageReturnInfo = {
  targets: ReturnTarget[];
  refusal?: ReturnRefusal;
  /** The load waiting for release that holds it: «Στον κλίβανο» takes that whole load back (reopenProcessLoad). */
  loadId?: string;
  /** The uses its round's send counted, given back if it goes back to the department (core/usesRefund). */
  refund?: UsesRefund[];
};

/** Undoing a dispatch, receipt, stage or delivery made by mistake (see core/movementUndo). */
export function useUndoActions(
  p: ReturnType<typeof useSurgiSession> & ReturnType<typeof useSurgiRecords> & ReturnType<typeof useSurgiHelpers>,
) {
  const {
    addMovement,
    assetName,
    can,
    currentUser,
    deliveries,
    movements,
    notify,
    preparations,
    processLoads,
    receipts,
    role,
    setIssues,
    setProcessLoads,
    setRecallCases,
    setSets,
    setTools,
    sets,
    sterilizationReleases,
    sterilizationWorkflow,
    tools,
    updateState,
    workflowCheckpoints,
  } = p;
  const actor = () => ({
    role,
    manager: can('asset.usage.configure'),
    userId: currentUser.id,
    name: currentUser.name,
    department: currentUser.department,
  });
  const assetOf = (kind: AssetKind, id: string) =>
    kind === 'SET' ? sets.find(s => s.id === id) : tools.find(t => t.id === id);

  /** The movement this Set or instrument could have undone, and whether this person may. */
  const undoInfo = (kind: AssetKind, id: string): UndoInfo | undefined => {
    const asset = assetOf(kind, id);
    if (!asset) return undefined;
    const movement = latestUndoable(movements, asset.barcode);
    if (!movement) return undefined;
    const who = actor();
    // An older movement kept nothing: the admin and the supervisor (and a department, its own dispatch) undo
    // it as far as it can be worked out.
    const snapshot =
      movement.undo ??
      (who.manager || who.role === 'DEPARTMENT'
        ? legacySnapshot(movement, kind, id, {
            sets,
            tools,
            stages: sterilizationWorkflow.stages,
            receipts,
            deliveries,
            preparations,
            checkpoints: workflowCheckpoints,
            releases: sterilizationReleases,
          })
        : undefined);
    if (!snapshot) return undefined;
    const allowed = undoPermission(movement, asset, who, new Date(), snapshot);
    // A Set whose instruments changed since (one replaced, moved or sent to Service) is not put back.
    if (allowed.ok && !membersUnchanged(snapshot, tools)) return {movement, snapshot, ok: false, reason: 'MOVED_ON'};
    // Loaded by mistake: only out of a load whose cycle is still running, and not its only item.
    if (allowed.ok && snapshot.action === 'LOADING') {
      const load = processLoads.find(l => l.id === snapshot.loadId);
      if (!load || load.status !== 'OPEN' || !load.items.some(i => i.assetKind === kind && i.assetId === id))
        return {movement, snapshot, ok: false, reason: 'MOVED_ON'};
      if (load.items.length === 1) return {movement, snapshot, ok: false, reason: 'LAST_IN_LOAD'};
    }
    return {movement, snapshot, ...allowed};
  };

  /** Puts the Set or instrument back as it was before its latest movement, and records why. */
  const undoMovement = (kind: AssetKind, id: string, reason: string) => {
    const info = undoInfo(kind, id);
    const snapshot = info?.snapshot;
    if (!info || !info.ok || !snapshot || !reason.trim()) return false;
    const before = (k: AssetKind) => new Map(snapshot.assets.filter(a => a.kind === k).map(a => [a.id, a.before]));
    const setsBefore = before('SET');
    const toolsBefore = before('TOOL');
    setSets(list => list.map(s => (setsBefore.has(s.id) ? restoreFields(s, setsBefore.get(s.id)!) : s)));
    setTools(list => list.map(t => (toolsBefore.has(t.id) ? restoreFields(t, toolsBefore.get(t.id)!) : t)));
    // A problem the receipt reported is closed with the receipt.
    if (snapshot.issueIds?.length) {
      const opened = new Set(snapshot.issueIds);
      setIssues(list =>
        list.map(i =>
          opened.has(i.id) && i.status === 'OPEN'
            ? {...i, status: 'RESOLVED', note: `${i.note} · Αναιρέθηκε η κίνηση: ${reason.trim()}`}
            : i,
        ),
      );
    }
    // Taken out of the running sterilizer load it was put in by mistake.
    if (snapshot.action === 'LOADING' && snapshot.loadId) {
      setProcessLoads(list =>
        list.map(l =>
          l.id === snapshot.loadId
            ? {...l, items: l.items.filter(i => !(i.assetKind === kind && i.assetId === id))}
            : l,
        ),
      );
    }
    // A recalled item the receipt counted as returned is awaited again.
    if (snapshot.recall?.length) {
      const recalled = new Map(snapshot.recall.map(r => [r.caseId, r]));
      setRecallCases(cases =>
        cases.map(c =>
          recalled.has(c.id)
            ? {
                ...c,
                items: c.items.map(item =>
                  item.assetKind === snapshot.kind && item.assetId === snapshot.id
                    ? {...item, status: recalled.get(c.id)!.status, returnedAt: recalled.get(c.id)!.returnedAt}
                    : item,
                ),
              }
            : c,
        ),
      );
    }
    const m = info.movement;
    addMovement({
      asset: m.asset,
      assetKind: m.assetKind,
      from: m.to,
      to: m.from,
      status: `Αναίρεση: ${m.status}`,
      by: currentUser.name,
      note: reason.trim(),
      undoes: m.id,
      ...(snapshot.legacy && snapshot.recordId ? {cancels: snapshot.recordId} : {}),
    });
    notify(tr('Αναιρέθηκε η κίνηση του {0}.', m.asset.split(' · ')[0]));
    return true;
  };

  /**
   * The stages a Sterilization item may be put back to by hand. Only who may correct uses (owner, hospital
   * admin, Sterilization supervisor) is offered it; an item in a running sterilizer load, or the last of a load
   * waiting for release, is refused.
   */
  const stageReturnInfo = (kind: AssetKind, id: string): StageReturnInfo | undefined => {
    const info = stageReturnTargets(kind, id);
    if (!info?.targets.some(t => t.id === 'DEPARTMENT')) return info;
    const refund = roundUsesRefund(kind, id, sets, tools, movements);
    return refund.length ? {...info, refund} : info;
  };
  const stageReturnTargets = (kind: AssetKind, id: string): StageReturnInfo | undefined => {
    if (!can('asset.usage.configure')) return undefined;
    const asset = assetName(kind, id);
    if (!asset || (kind === 'TOOL' && (asset as {mode?: string}).mode !== 'STANDALONE')) return undefined;
    const targets = returnTargets(sterilizationWorkflow.stages, asset.state, asset.department);
    if (!targets.length) return undefined;
    const holds = (status: string) =>
      processLoads.find(
        l =>
          l.kind === 'STERILIZATION' &&
          l.status === status &&
          l.items.some(i => i.assetKind === kind && i.assetId === id),
      );
    if (holds('OPEN')) return {targets, refusal: 'IN_RUNNING_LOAD'};
    const inWasher = processLoads.some(
      l => l.kind === 'WASHING' && l.status === 'OPEN' && l.items.some(i => i.assetKind === kind && i.assetId === id),
    );
    if (inWasher) return {targets, refusal: 'IN_WASHER'};
    const waiting = holds('AWAITING_RELEASE');
    // Nothing of its load released yet: it can go back into the sterilizer, with the whole load (the cycle is the
    // load's); the only item left can go nowhere else.
    if (waiting && !sterilizationReleases.some(r => r.loadId === waiting.id)) {
      const back: ReturnTarget = {
        id: 'STERILIZER',
        state: 'IN_STERILIZATION',
        label: waiting.items.length > 1 ? 'Στον κλίβανο · όλο το φορτίο' : 'Στον κλίβανο',
      };
      return {targets: waiting.items.length === 1 ? [back] : [back, ...targets], loadId: waiting.id};
    }
    if (waiting?.items.length === 1) return {targets, refusal: 'LAST_IN_LOAD'};
    return {targets};
  };

  /** Puts the item back to an earlier stage, with a reason; the move is in the history and can be undone. */
  const returnToStage = (kind: AssetKind, id: string, stage: ReturnTargetId, reason: string) => {
    const info = stageReturnInfo(kind, id);
    const asset = assetName(kind, id);
    const target = info?.targets.find(t => t.id === stage);
    // Back into the sterilizer is the whole load's (reopenProcessLoad), not this item's.
    if (!info || info.refusal || !asset || !target || target.id === 'STERILIZER' || !reason.trim()) return false;
    const from =
      asset.state === 'IN_DEPARTMENT'
        ? asset.department
        : sterilizationWorkflow.stages.find(s => workflowStageState[s.id] === asset.state)?.labelEl;
    const to = target.id === 'DEPARTMENT' ? asset.department || 'Τμήμα' : target.label;
    const undo = takeSnapshot('RETURN', kind, id, sets, tools, {after: target.state as AssetState});
    // Taken out of the load that waited for release: the rest of the load is released without it.
    setProcessLoads(list =>
      list.map(l =>
        l.kind === 'STERILIZATION' &&
        l.status === 'AWAITING_RELEASE' &&
        l.items.some(i => i.assetKind === kind && i.assetId === id)
          ? {...l, items: l.items.filter(i => !(i.assetKind === kind && i.assetId === id))}
          : l,
      ),
    );
    updateState(kind, id, target.state as AssetState);
    const returnId = `m${uniqueStamp()}`;
    addMovement({
      id: returnId,
      asset: `${asset.barcode} · ${asset.name}`,
      assetKind: kind,
      from: from || asset.state,
      to,
      status: target.id === 'DEPARTMENT' ? 'Επιστροφή στο τμήμα' : 'Επιστροφή σε προηγούμενο στάδιο',
      by: currentUser.name,
      note: reason.trim(),
      undo,
    });
    // Back in the department as it was before it was sent: the uses that send counted are given back, each written
    // in the history as a correction of the uses (undone with the return, whose snapshot keeps them as they were).
    const refund = target.id === 'DEPARTMENT' ? info.refund || [] : [];
    if (refund.length) {
      const after = new Map(refund.map(r => [`${r.kind}:${r.id}`, r.after]));
      setTools(list => list.map(t => (after.has(`TOOL:${t.id}`) ? {...t, uses: after.get(`TOOL:${t.id}`)!} : t)));
      setSets(list => list.map(s => (after.has(`SET:${s.id}`) ? {...s, uses: after.get(`SET:${s.id}`)!} : s)));
      for (const r of refund)
        addMovement({
          asset: `${r.barcode} · ${r.name}`,
          assetKind: r.kind,
          from: to,
          to,
          status: `${correctionText(r.before, r.after, r.limit, 'Διόρθωση χρήσεων')} · Επιστροφή στο τμήμα`,
          by: currentUser.name,
          causedBy: returnId,
        });
    }
    notify(
      refund.length
        ? tr('{0}: επέστρεψε στο στάδιο «{1}»· επιστράφηκαν οι χρήσεις της αποστολής.', asset.barcode, to)
        : tr('{0}: επέστρεψε στο στάδιο «{1}».', asset.barcode, to),
    );
    return true;
  };

  return {undoInfo, undoMovement, stageReturnInfo, returnToStage};
}
