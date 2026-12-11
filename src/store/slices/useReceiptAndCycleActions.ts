import {releaseIndicatorVerdict} from '../../core/releaseIndicators';
import {usesThisTime} from '../../core/usageStatus';
import {usesLeftText} from '../../core/usageHistory';
import type {
  AssetKind,
  PreparationRecord,
  ReceiptRecord,
  SterilizationCycleRecord,
  SterilizationReleaseRecord,
} from '../../types/domain';
import {formatStoreDateTime, uniqueStamp} from '../helpers';
import {demoSigned} from '../../data/cloud/handover';
import {savedTogether} from '../../data/cloud/useAppRecordSync';
import type {
  PreparationPayload,
  ReceivePayload,
  SterilizationCompletionPayload,
  SterilizationReleasePayload,
} from '../types';
import {workflowStageState} from '../../core/workflow';
import {takeSnapshot} from '../../core/movementUndo';
import {tr} from '../../i18n';
import type {useSurgiSession} from './useSurgiSession';
import type {useSurgiRecords} from './useSurgiRecords';
import type {useSurgiHelpers} from './useSurgiHelpers';

export function useReceiptAndCycleActions(
  p: ReturnType<typeof useSurgiSession> & ReturnType<typeof useSurgiRecords> & ReturnType<typeof useSurgiHelpers>,
) {
  const {
    addMovement,
    assertCirculationAllowed,
    assetName,
    currentUser,
    enabledStages,
    livesConsumedBy,
    nextStateAfter,
    notify,
    recallCases,
    reprocessState,
    setIssues,
    setPreparations,
    setRecallCases,
    setReceipts,
    setSets,
    setSterilizationCycles,
    setSterilizationReleases,
    setTools,
    sets,
    sterilizationCycles,
    sterilizationWorkflow,
    tools,
    updateState,
    releaseShelfLife,
    chooseShelfLife,
  } = p;

  const sendToSterilization = (
    kind: AssetKind,
    id: string,
    patientCode?: string,
    note?: string,
    unusedToolIds: string[] = [],
    usesByToolId: Record<string, number> = {},
    atReceipt = false,
    notUsedReason?: string,
  ) => {
    const a = assetName(kind, id);
    if (!a || !assertCirculationAllowed(kind, id)) return false;
    // Sent back for reprocessing without a use (opened by mistake, or its sterility expired): no patient, no use.
    const noUse = !!notUsedReason;
    // Limited-use instruments the department marked as not used (the Set was opened, the instrument was not):
    // they go to Sterilization without losing a use.
    const unused = new Set(unusedToolIds);
    const notUsed = livesConsumedBy(kind, id).filter(t => noUse || unused.has(t.id));
    const limited = livesConsumedBy(kind, id).filter(t => !noUse && !unused.has(t.id));
    const setLimited = !noUse && kind === 'SET' && !!sets.find(s => s.id === id)?.maxUses;
    if ((limited.length || setLimited) && !patientCode?.trim()) {
      notify(tr('{0}: απαιτείται κωδικός ασθενούς για εργαλεία περιορισμένων χρήσεων.', a.barcode), true);
      return false;
    }
    const at = formatStoreDateTime();
    const usesOf = (t: (typeof limited)[number]) => usesThisTime(t, usesByToolId[t.id]);
    // Only an instrument with a limit runs out; one used with a wear check is just counted.
    const exhausted = limited.filter(t => !!t.maxUses && t.uses + usesOf(t) >= t.maxUses);
    const several = limited.filter(t => usesOf(t) > 1);
    const exhaustedIds = new Set(exhausted.map(t => t.id));
    const limitedIds = new Set(limited.map(t => t.id));
    const dispatchedToolExhausted = kind === 'TOOL' && exhaustedIds.has(id);
    // As it is before the dispatch, so that a dispatch made by mistake can be undone.
    const undo = takeSnapshot('DISPATCH', kind, id, sets, tools, {
      after: dispatchedToolExhausted ? 'RETIRED' : 'PENDING_STERILIZATION',
      usesCounted: limited.length > 0 || setLimited,
      took: Object.fromEntries(limited.map(t => [t.id, usesOf(t)])),
    });
    if (!dispatchedToolExhausted) updateState(kind, id, 'PENDING_STERILIZATION');
    if (limited.length) {
      setTools(list =>
        list.map(t => {
          if (!limitedIds.has(t.id)) return t;
          const used = {...t, uses: t.uses + usesOf(t)};
          return exhaustedIds.has(t.id)
            ? {
                ...used,
                state: 'RETIRED' as const,
                retiredAt: at,
                retiredReason: 'Συμπλήρωση ορίου χρήσεων',
                // Out of its Set, so no longer a member of one (as the nightly integrity check expects).
                mode: 'STANDALONE' as const,
                setId: undefined,
              }
            : used;
        }),
      );
    }
    if (setLimited || (kind === 'SET' && exhausted.length)) {
      setSets(list =>
        list.map(s =>
          s.id === id
            ? {
                ...s,
                uses: setLimited ? (s.uses || 0) + 1 : s.uses,
                actual: Math.max(0, s.actual - exhausted.length),
              }
            : s,
        ),
      );
    }
    // What is left of the dispatched item itself after this use, as the user reads it on the instrument.
    const ownTool = kind === 'TOOL' ? limited.find(t => t.id === id && t.maxUses) : undefined;
    const ownSet = setLimited ? sets.find(s => s.id === id) : undefined;
    const left = ownTool
      ? ` · ${usesLeftText(ownTool.uses + usesOf(ownTool), ownTool.maxUses!)}`
      : ownSet?.maxUses
        ? ` · ${usesLeftText((ownSet.uses || 0) + 1, ownSet.maxUses)}`
        : '';
    const dispatchId = `m${uniqueStamp()}-${Math.random().toString(36).slice(2, 6)}`;
    addMovement({
      id: dispatchId,
      asset: `${a.barcode} · ${a.name}`,
      assetKind: kind,
      from: a.department || currentUser.department || 'Τμήμα',
      to: 'Κεντρική Αποστείρωση',
      status: `${
        atReceipt
          ? `Αποστολή προς αποστείρωση · χωρίς ηλεκτρονική αποστολή από το τμήμα · καταγραφή στην παραλαβή από ${currentUser.name}`
          : `Ηλεκτρονική αποστολή · ${currentUser.name} (${currentUser.id}) · αναμονή φυσικής παραλαβής`
      }${
        limited.length - several.length
          ? ` · −1 χρήση σε ${limited.length - several.length} εργαλεί${limited.length - several.length === 1 ? 'ο' : 'α'}`
          : ''
      }${several.map(t => ` · −${usesOf(t)} χρήσεις (clips) · ${t.barcode}`).join('')}${
        noUse
          ? ` · ${notUsedReason} · χωρίς χρήση`
          : notUsed.length
            ? ` · χωρίς χρήση: ${notUsed.map(t => t.barcode).join(', ')}`
            : ''
      }${left}`,
      by: currentUser.name,
      patientCode: noUse ? undefined : patientCode,
      note,
      undo,
    });
    exhausted.forEach(t =>
      addMovement({
        asset: `${t.barcode} · ${t.name}`,
        assetKind: 'TOOL',
        from: kind === 'SET' ? `Set ${a.barcode}` : a.department || currentUser.department || 'Τμήμα',
        to: 'Εκτός χρήσης',
        status: `Συμπλήρωση ορίου χρήσεων (${t.maxUses}/${t.maxUses}) · αυτόματα εκτός χρήσης`,
        by: currentUser.name,
        patientCode,
        causedBy: dispatchId,
      }),
    );
    notify(
      exhausted.length
        ? tr(
            '{0} προωθήθηκε προς Αποστείρωση. Συμπληρώθηκε το όριο χρήσεων: {1} — τέθηκε εκτός χρήσης.',
            a.barcode,
            exhausted.map(t => t.barcode).join(', '),
          )
        : tr('{0} προωθήθηκε ηλεκτρονικά προς Αποστείρωση από {1}.', a.barcode, currentUser.name),
    );
    return true;
  };
  /** Sterilization confirms it saw an out-of-use notice (the tool was physically set aside). */
  const acknowledgeOutOfUse = (id: string) =>
    setTools(list =>
      list.map(t =>
        t.id === id && t.state === 'RETIRED'
          ? {...t, retiredNoticeSeenAt: formatStoreDateTime(), retiredNoticeSeenBy: currentUser.name}
          : t,
      ),
    );
  const receiveAtSterilization = (kind: AssetKind, id: string, payload: ReceivePayload) => {
    const a = assetName(kind, id);
    if (!a) return;
    const setAsset = kind === 'SET' ? sets.find(x => x.id === id) : undefined;
    const physicalExpected = setAsset ? tools.filter(t => t.setId === id).length : undefined;
    const checkedCount =
      setAsset && payload.checkPerformed ? (payload.checkedCount ?? physicalExpected ?? setAsset.actual) : undefined;
    const issueId = `i${uniqueStamp()}`;
    const opensIssue = !!(payload.checkPerformed && payload.checkResult && payload.checkResult !== 'OK');
    // As it is before the receipt, so that a receipt made by mistake can be undone.
    const recordId = `r${uniqueStamp()}-${Math.random().toString(36).slice(2, 7)}`;
    const undo = takeSnapshot('RECEIPT', kind, id, sets, tools, {
      after: nextStateAfter('RECEIPT'),
      issueIds: opensIssue ? [issueId] : undefined,
      recordId,
      recall: recallCases.flatMap(c =>
        c.status !== 'OPEN'
          ? []
          : c.items
              .filter(item => item.assetKind === kind && item.assetId === id)
              .map(item => ({caseId: c.id, status: item.status, returnedAt: item.returnedAt})),
      ),
    });
    const record: ReceiptRecord = {
      id: recordId,
      workflowVersion: sterilizationWorkflow.version,
      batchId: payload.batchId,
      assetId: id,
      assetKind: kind,
      barcode: a.barcode,
      assetName: a.name,
      fromDepartment: a.department || 'Τμήμα',
      toDepartment: 'Κεντρική Αποστείρωση',
      handoverSignatureId: payload.handoverSignatureId,
      // The Demo's sample people sign in the app (no server signature): their signature counts as confirmed.
      counterpartyVerified: demoSigned(payload.deliveredByUserId, payload.handoverSignatureId),
      deliveredByUserId: payload.deliveredByUserId,
      deliveredByName: payload.deliveredByName,
      deliveredByDepartment: payload.deliveredByDepartment,
      receivedByUserId: currentUser.id,
      receivedByName: currentUser.name,
      receivedByDepartment: currentUser.department,
      at: formatStoreDateTime(),
      note: payload.note,
      visibleDeviation: payload.visibleDeviation ?? false,
      departmentMismatch: payload.departmentMismatch ?? false,
      departmentMismatchReason: payload.departmentMismatchReason,
      expected: physicalExpected,
      actual: setAsset ? (checkedCount ?? physicalExpected ?? setAsset.actual) : undefined,
      checkPerformed: payload.checkPerformed,
      checkedCount,
      checkResult: payload.checkPerformed ? payload.checkResult || 'OK' : undefined,
      checkNote: payload.checkPerformed ? payload.checkNote : undefined,
      itemChecks: payload.checkPerformed ? payload.itemChecks : undefined,
      setChecks: payload.checkPerformed ? payload.setChecks : undefined,
    };
    setReceipts(x => [record, ...x]);
    setRecallCases(cases =>
      cases.map(c =>
        c.status !== 'OPEN'
          ? c
          : {
              ...c,
              items: c.items.map(item =>
                item.assetKind === kind && item.assetId === id
                  ? {...item, status: 'REPROCESSING', returnedAt: record.at}
                  : item,
              ),
            },
      ),
    );
    if (kind === 'SET' && payload.checkPerformed && checkedCount !== undefined)
      setSets(x => x.map(s => (s.id === id ? {...s, actual: checkedCount} : s)));
    if (opensIssue) {
      const issueType =
        payload.checkResult === 'MISSING'
          ? 'Έλλειψη'
          : payload.checkResult === 'DAMAGE'
            ? 'Βλάβη'
            : 'Παρατήρηση παραλαβής';
      setIssues(x => [
        {
          id: issueId,
          asset: `${a.barcode} · ${a.name}`,
          type: issueType,
          status: 'OPEN',
          created: formatStoreDateTime(),
          department: a.department || 'Τμήμα',
          note:
            payload.checkNote ||
            `${kind === 'SET' ? `Αναμενόμενα ${physicalExpected} / παραλήφθηκαν ${checkedCount}` : 'Πρόβλημα κατά την παραλαβή'}`,
        },
        ...x,
      ]);
    }
    updateState(kind, id, nextStateAfter('RECEIPT'));
    addMovement({
      asset: `${a.barcode} · ${a.name}`,
      assetKind: kind,
      from: a.department || 'Τμήμα',
      to:
        sterilizationWorkflow.stages.find(
          stage => stage.id === enabledStages[enabledStages.findIndex(stage => stage.id === 'RECEIPT') + 1]?.id,
        )?.labelEl || 'Επόμενο στάδιο',
      status: payload.visibleDeviation
        ? 'Φυσική παραλαβή · εμφανής απόκλιση'
        : payload.checkPerformed
          ? 'Φυσική παραλαβή + καταμέτρηση'
          : 'Φυσική παραλαβή · χωρίς εμφανή απόκλιση',
      by: `${currentUser.name} · παρέδωσε ${payload.deliveredByName}`,
      undo,
    });
    notify(
      payload.checkPerformed
        ? tr('Παραλήφθηκε {0} από την Αποστείρωση και καταγράφηκε ο έλεγχος.', a.barcode)
        : tr('Παραλήφθηκε {0} από την Αποστείρωση.', a.barcode),
    );
    return record;
  };
  const recordPreparation = (kind: AssetKind, id: string, payload: PreparationPayload) => {
    const a = assetName(kind, id);
    if (!a) return;
    const record: PreparationRecord = {
      id: `p${uniqueStamp()}`,
      workflowVersion: sterilizationWorkflow.version,
      assetId: id,
      assetKind: kind,
      barcode: a.barcode,
      assetName: a.name,
      department: a.department || 'Τμήμα',
      preparedByUserId: currentUser.id,
      preparedByName: currentUser.name,
      preparedByDepartment: currentUser.department,
      at: formatStoreDateTime(),
      toolIds: payload.toolIds,
      checkedToolIds: payload.checkedToolIds,
      allOk: payload.allOk,
      processChecks: payload.processChecks,
      note: payload.note,
    };
    // As it is before, so that a preparation recorded by mistake can be undone.
    const undo = takeSnapshot('STAGE', kind, id, sets, tools, {
      after: nextStateAfter('PREPARATION'),
      recordId: record.id,
      stage: sterilizationWorkflow.stages.find(stage => stage.id === 'PREPARATION')?.labelEl || 'Σύνθεση',
    });
    setPreparations(x => [record, ...x]);
    chooseShelfLife(kind, id, payload.shelfLifeMonths);
    updateState(kind, id, nextStateAfter('PREPARATION'));
    addMovement({
      asset: `${a.barcode} · ${a.name}`,
      assetKind: kind,
      from: 'Σύνθεση',
      to:
        sterilizationWorkflow.stages.find(stage => workflowStageState[stage.id] === nextStateAfter('PREPARATION'))
          ?.labelEl || 'Επόμενο στάδιο',
      status: 'Σύνθεση / προετοιμασία ολοκληρώθηκε · προς κλιβανισμό',
      by: currentUser.name,
      undo,
    });
    notify(tr('Η σύνθεση / προετοιμασία του {0} καταγράφηκε.', a.barcode));
    return record;
  };
  const completeSterilizationCycle = (kind: AssetKind, id: string, payload: SterilizationCompletionPayload) => {
    const a = assetName(kind, id);
    if (!a) return;
    const toolIds = kind === 'SET' ? tools.filter(t => t.setId === id).map(t => t.id) : [id];
    const record: SterilizationCycleRecord = {
      id: `sc${uniqueStamp()}`,
      workflowVersion: sterilizationWorkflow.version,
      loadId: payload.loadId,
      assetId: id,
      assetKind: kind,
      barcode: a.barcode,
      assetName: a.name,
      department: a.department || 'Τμήμα',
      sterilizer: payload.sterilizer,
      cycleNumber: payload.cycleNumber,
      program: payload.program,
      indicatorResult: payload.indicatorResult,
      result: payload.indicatorResult === 'FAIL' ? 'FAILED' : 'PASSED',
      note: payload.note,
      completedByUserId: currentUser.id,
      completedByName: currentUser.name,
      completedByDepartment: currentUser.department,
      completedAt: formatStoreDateTime(),
      toolIds,
    };
    setSterilizationCycles(x => [record, ...x]);
    if (record.result === 'FAILED') {
      addMovement({
        asset: `${a.barcode} · ${a.name}`,
        assetKind: kind,
        from: 'Αποστείρωση',
        to: 'Αποστείρωση',
        status: `Αποτυχία κύκλου ${payload.cycleNumber} · ${payload.sterilizer}`,
        by: currentUser.name,
      });
      notify(
        tr(
          'Ο κύκλος {0} καταγράφηκε ως αποτυχημένος. Το {1} παραμένει προς επανεπεξεργασία.',
          payload.cycleNumber,
          a.barcode,
        ),
        true,
      );
      return record;
    }
    setTools(list =>
      list.map(tool => (toolIds.includes(tool.id) ? {...tool, sterilizations: (tool.sterilizations || 0) + 1} : tool)),
    );
    updateState(kind, id, nextStateAfter('STERILIZATION'));
    addMovement({
      asset: `${a.barcode} · ${a.name}`,
      assetKind: kind,
      from: 'Αποστείρωση',
      to:
        sterilizationWorkflow.stages.find(stage => workflowStageState[stage.id] === nextStateAfter('STERILIZATION'))
          ?.labelEl || 'Επόμενο στάδιο',
      status: `Κύκλος ολοκληρώθηκε · ${payload.sterilizer} · ${payload.cycleNumber} · ${payload.program}`,
      by: currentUser.name,
    });
    notify(tr('{0}: ο κύκλος ολοκληρώθηκε και αναμένει έλεγχο αποδέσμευσης.', a.barcode));
    return record;
  };
  const releaseSterilization = (kind: AssetKind, id: string, payload: SterilizationReleasePayload) => {
    const a = assetName(kind, id);
    if (!a || a.state !== 'AWAITING_RELEASE') return;
    const cycle = sterilizationCycles.find(c => c.id === payload.cycleRecordId && c.assetId === id);
    if (!cycle) return;
    const policy = sterilizationWorkflow.releasePolicy || {
      requireChemicalIndicator: false,
      biologicalIndicator: 'OPTIONAL' as const,
      allowReleaseWhileBiPending: false,
    };
    const canRelease =
      payload.physicalParametersOk &&
      payload.packagingIntegrityOk &&
      releaseIndicatorVerdict(
        policy,
        payload.chemicalIndicatorOk ? 'PASS' : 'NOT_RECORDED',
        payload.biologicalIndicatorResult,
      ).ok &&
      payload.decision === 'RELEASED';
    const decision = canRelease ? 'RELEASED' : 'REPROCESS';
    const shelfLife = decision === 'RELEASED' ? releaseShelfLife(kind, id) : undefined;
    const record: SterilizationReleaseRecord = {
      id: `sr${uniqueStamp()}`,
      workflowVersion: sterilizationWorkflow.version,
      loadId: payload.loadId,
      assetId: id,
      assetKind: kind,
      barcode: a.barcode,
      assetName: a.name,
      department: a.department || 'Τμήμα',
      cycleRecordId: cycle.id,
      cycleNumber: cycle.cycleNumber,
      sterilizer: cycle.sterilizer,
      physicalParametersOk: payload.physicalParametersOk,
      chemicalIndicatorOk: payload.chemicalIndicatorOk,
      packagingIntegrityOk: payload.packagingIntegrityOk,
      biologicalIndicatorResult: payload.biologicalIndicatorResult,
      decision,
      note: payload.note,
      releasedByUserId: currentUser.id,
      releasedByName: currentUser.name,
      releasedByDepartment: currentUser.department,
      releasedAt: formatStoreDateTime(),
      ...shelfLife,
    };
    setSterilizationReleases(x => [record, ...x]);
    if (shelfLife) {
      updateState(kind, id, nextStateAfter('RELEASE'), shelfLife);
      addMovement({
        asset: `${a.barcode} · ${a.name}`,
        assetKind: kind,
        from: 'Αποδέσμευση',
        to:
          sterilizationWorkflow.stages.find(stage => workflowStageState[stage.id] === nextStateAfter('RELEASE'))
            ?.labelEl || 'Έτοιμα για παραλαβή',
        status: `Αποδεσμεύτηκε · κύκλος ${cycle.cycleNumber} · ${cycle.sterilizer}`,
        by: currentUser.name,
      });
      notify(tr('{0}: αποδεσμεύτηκε και είναι έτοιμο για παραλαβή.', a.barcode));
      return record;
    }
    updateState(kind, id, reprocessState());
    addMovement({
      asset: `${a.barcode} · ${a.name}`,
      assetKind: kind,
      from: 'Αποδέσμευση',
      to:
        sterilizationWorkflow.stages.find(stage => workflowStageState[stage.id] === reprocessState())?.labelEl ||
        'Επανεπεξεργασία',
      status: `Μη αποδέσμευση · προς επανεπεξεργασία · κύκλος ${cycle.cycleNumber}`,
      by: currentUser.name,
    });
    notify(tr('{0}: δεν αποδεσμεύτηκε και επέστρεψε για επανεπεξεργασία.', a.barcode), true);
    return record;
  };
  return {
    acknowledgeOutOfUse,
    completeSterilizationCycle,
    // All its records reach the server together, or none of them (S5).
    receiveAtSterilization: savedTogether(receiveAtSterilization),
    recordPreparation,
    // All its records reach the server together, or none of them (S5).
    releaseSterilization: savedTogether(releaseSterilization),
    sendToSterilization,
  };
}
