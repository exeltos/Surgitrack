import {useMemo} from 'react';
import {normalizeCode} from '../../core/toolCode';
import type {AssetKind, AssetState} from '../../types/domain';
import {getLifecycleAlerts, normalizeUsageLimit} from '../helpers';
import type {SetUpdatePatch, ToolUpdatePatch} from '../types';
import {renameComposition, staleCompositionLines} from '../../core/nameCheck';
import {templateAsHeld, templateWithAdded} from '../../core/compositionCheck';
import {describeChanges} from '../../core/editChanges';
import {correctionText} from '../../core/usageHistory';
import {tr} from '../../i18n';
import type {useSurgiSession} from './useSurgiSession';
import type {useSurgiRecords} from './useSurgiRecords';
import type {useSurgiHelpers} from './useSurgiHelpers';
import type {useReceiptAndCycleActions} from './useReceiptAndCycleActions';
import type {useLoadActions} from './useLoadActions';
import type {useAssetHelpers} from './useAssetHelpers';
import type {useAssetCatalogActions} from './useAssetCatalogActions';
import type {useAssetStatusActions} from './useAssetStatusActions';

export function useAssetEditActions(
  p: ReturnType<typeof useSurgiSession> &
    ReturnType<typeof useSurgiRecords> &
    ReturnType<typeof useSurgiHelpers> &
    ReturnType<typeof useReceiptAndCycleActions> &
    ReturnType<typeof useLoadActions> &
    ReturnType<typeof useAssetHelpers> &
    ReturnType<typeof useAssetCatalogActions> &
    ReturnType<typeof useAssetStatusActions>,
) {
  const {addMovement, can, currentUser, notify, setSets, setTools, sets, systemSettings, tools, undoable} = p;

  /** Lives (usage limits) change only by the admin or the Sterilization supervisor. */
  const withoutUsageUnlessAllowed = <T extends {maxUses?: number; wearCheck?: boolean; multiUse?: boolean}>(
    patch: T,
  ): T => {
    if (!('maxUses' in patch || 'wearCheck' in patch || 'multiUse' in patch) || can('asset.usage.configure'))
      return patch;
    const rest = {...patch};
    delete rest.maxUses;
    delete rest.wearCheck;
    delete rest.multiUse;
    return rest;
  };
  const updateSet = (id: string, rawPatch: SetUpdatePatch) => {
    const patch = withoutUsageUnlessAllowed(rawPatch);
    const before = sets.find(s => s.id === id);
    if (!before) return;
    const barcodeChanged = patch.barcode && patch.barcode !== before.barcode;
    const normalizedBarcode = patch.barcode?.trim().toUpperCase();
    if (normalizedBarcode && sets.some(s => s.id !== id && s.barcode === normalizedBarcode)) {
      notify(tr('Το barcode {0} χρησιμοποιείται ήδη.', normalizedBarcode), true);
      return;
    }
    const requestedDepartment = (patch.department ?? before.department).trim();
    const departmentWasEdited = patch.department !== undefined;
    const nextState: AssetState = departmentWasEdited
      ? requestedDepartment
        ? 'IN_DEPARTMENT'
        : 'IN_STOCK'
      : (patch.state ?? before.state);
    const inStock = nextState === 'IN_STOCK';
    const department = inStock ? '' : requestedDepartment;
    if (!inStock && !department) {
      notify(tr('Ορίστε Τμήμα για να βγει το Σετ από το Απόθεμα.'), true);
      return;
    }
    const nextPatch = {
      ...patch,
      state: nextState,
      department,
      ...(normalizedBarcode ? {barcode: normalizedBarcode} : {}),
      ...(barcodeChanged ? {legacyBarcodes: [...(before.legacyBarcodes || []), before.barcode]} : {}),
    };
    setSets(list => list.map(s => (s.id === id ? {...s, ...nextPatch} : s)));
    if (inStock || department !== before.department || nextState !== before.state)
      setTools(list =>
        list.map(t =>
          t.setId === id
            ? {...t, mode: 'SET_MEMBER', department: inStock ? undefined : department, state: nextState}
            : t,
        ),
      );
    // What changed, field by field, so the history shows a correction and what was there before.
    const changes = describeChanges(
      before as unknown as Record<string, unknown>,
      {...patch, ...(normalizedBarcode ? {barcode: normalizedBarcode} : {})} as Record<string, unknown>,
    );
    const stockChange =
      before.state !== nextState
        ? inStock
          ? ' · Μεταφορά ολόκληρου Σετ στο Απόθεμα'
          : ' · Έξοδος Σετ από Απόθεμα'
        : '';
    addMovement({
      asset: `${before.barcode} · ${patch.name || before.name}`,
      assetKind: 'SET',
      from: 'Στοιχεία Σετ',
      to: inStock ? 'Απόθεμα Σετ' : 'Στοιχεία Σετ',
      status: ['Επεξεργασία στοιχείων Σετ', ...changes].join(' · ') + stockChange,
      by: currentUser.name,
    });
    notify(tr('{0}: οι αλλαγές αποθηκεύτηκαν.', normalizedBarcode || before.barcode));
  };
  const updateTool = (id: string, rawPatch: ToolUpdatePatch) => {
    const patch = withoutUsageUnlessAllowed(rawPatch);
    const before = tools.find(t => t.id === id);
    if (!before) return;
    const barcodeChanged = patch.barcode && patch.barcode !== before.barcode;
    const normalizedBarcode = patch.barcode?.trim().toUpperCase();
    if (normalizedBarcode && tools.some(t => t.id !== id && t.barcode === normalizedBarcode)) {
      notify(tr('Το barcode {0} χρησιμοποιείται ήδη.', normalizedBarcode), true);
      return;
    }
    const parentSet = before.setId ? sets.find(s => s.id === before.setId) : undefined;
    const departmentWasEdited = patch.department !== undefined;
    const requestedDepartment = (patch.department ?? before.department ?? '').trim();
    let mode = before.mode;
    let setId = before.setId;
    let state = patch.state ?? before.state;
    let invariantDepartment = before.department;
    if (before.mode === 'SET_MEMBER') {
      invariantDepartment = parentSet?.state === 'IN_STOCK' ? undefined : parentSet?.department;
      state = parentSet?.state ?? state;
    } else if (departmentWasEdited) {
      if (requestedDepartment) {
        mode = 'STANDALONE';
        setId = undefined;
        state = 'IN_DEPARTMENT';
        invariantDepartment = requestedDepartment;
      } else {
        mode = 'STOCK';
        setId = undefined;
        state = 'IN_STOCK';
        invariantDepartment = undefined;
      }
    } else if (before.mode === 'STOCK') {
      invariantDepartment = undefined;
      state = 'IN_STOCK';
    }
    const nextPatch = {
      ...patch,
      mode,
      setId,
      state,
      department: invariantDepartment,
      ...(patch.code !== undefined ? {code: normalizeCode(patch.code)} : {}),
      ...(normalizedBarcode ? {barcode: normalizedBarcode} : {}),
      ...(barcodeChanged ? {legacyBarcodes: [...(before.legacyBarcodes || []), before.barcode]} : {}),
    };
    setTools(list => list.map(t => (t.id === id ? {...t, ...nextPatch} : t)));
    const changes = describeChanges(
      before as unknown as Record<string, unknown>,
      {...patch, ...(normalizedBarcode ? {barcode: normalizedBarcode} : {})} as Record<string, unknown>,
    );
    const locationChange =
      before.mode !== mode
        ? mode === 'STOCK'
          ? ' · Μεταφορά στο Απόθεμα'
          : ' · Μετατροπή σε μεμονωμένο σε χρήση'
        : '';
    addMovement({
      asset: `${before.barcode} · ${patch.name || before.name}`,
      assetKind: 'TOOL',
      from: 'Στοιχεία Εργαλείου',
      to: mode === 'STOCK' ? 'Απόθεμα εργαλείων' : 'Στοιχεία Εργαλείου',
      status: ['Επεξεργασία στοιχείων εργαλείου', ...changes].join(' · ') + locationChange,
      by: currentUser.name,
    });
    notify(tr('{0}: οι αλλαγές αποθηκεύτηκαν.', normalizedBarcode || before.barcode));
  };
  const renameTools = (changes: Array<{id: string; name: string}>, label: string) => {
    const byId = new Map(changes.map(c => [c.id, c.name.trim()]));
    const changing = tools.filter(t => byId.has(t.id) && byId.get(t.id) && byId.get(t.id) !== t.name);
    if (!changing.length) return;
    // A Set's composition lists the same instruments by code and name: those names follow.
    const renamed = new Map(changing.map(t => [`${(t.code || '').trim().toUpperCase()}|${t.name}`, byId.get(t.id)!]));
    const follow = (code: string, name: string) => renamed.get(`${code.trim().toUpperCase()}|${name}`);
    undoable(label, () => {
      setTools(list => list.map(t => (byId.has(t.id) && byId.get(t.id) ? {...t, name: byId.get(t.id)!} : t)));
      setSets(list =>
        list.map(set => {
          const compositionTemplate = renameComposition(set.compositionTemplate, follow);
          return compositionTemplate ? {...set, compositionTemplate} : set;
        }),
      );
      addMovement({
        asset: label,
        assetKind: 'TOOL',
        from: 'Ονομασίες εργαλείων',
        to: 'Ονομασίες εργαλείων',
        status: `Έλεγχος ονομασιών · ${changing.length} εργαλεία`,
        by: currentUser.name,
        note: label,
      });
      notify(tr('Άλλαξε η ονομασία σε {0} εργαλεία.', changing.length));
    });
  };
  /** Brings Set compositions in line with the instruments' names (for names changed before they followed). */
  const syncCompositionNames = () => {
    const follow = staleCompositionLines(tools);
    const updated = sets
      .map(set => ({set, compositionTemplate: renameComposition(set.compositionTemplate, follow)}))
      .filter(x => x.compositionTemplate);
    if (!updated.length) return;
    const byId = new Map(updated.map(x => [x.set.id, x.compositionTemplate!]));
    undoable(tr('Συνθέσεις Σετ: ονομασίες σε {0} Σετ', updated.length), () => {
      setSets(list => list.map(set => (byId.has(set.id) ? {...set, compositionTemplate: byId.get(set.id)} : set)));
      addMovement({
        asset: tr('Συνθέσεις Σετ'),
        assetKind: 'SET',
        from: 'Ονομασίες εργαλείων',
        to: 'Συνθέσεις Σετ',
        status: `Έλεγχος ονομασιών · συνθέσεις ${updated.length} Σετ`,
        by: currentUser.name,
      });
      notify(tr('Ενημερώθηκαν οι συνθέσεις {0} Σετ.', updated.length));
    });
  };
  const addToolsToSet = (setId: string, toolIds: string[]) => {
    const target = sets.find(item => item.id === setId);
    if (!target || !toolIds.length) return;
    const chosen = tools.filter(item => toolIds.includes(item.id) && item.setId !== setId);
    setTools(list =>
      list.map(item =>
        toolIds.includes(item.id)
          ? {...item, mode: 'SET_MEMBER' as const, setId: target.id, department: target.department, state: target.state}
          : item,
      ),
    );
    setSets(list =>
      list.map(item => {
        const removed = chosen.filter(tool => tool.setId === item.id).length;
        if (item.id === target.id)
          return {
            ...item,
            actual: item.actual + chosen.length,
            expected: Math.max(item.expected, item.actual + chosen.length),
            // The template follows: a replacement with another code takes the missing one's line.
            ...(item.compositionTemplate?.length
              ? {
                  compositionTemplate: templateWithAdded(
                    item.compositionTemplate,
                    tools.filter(tool => tool.setId === item.id && tool.state !== 'RETIRED'),
                    chosen,
                  ),
                }
              : {}),
          };
        return removed ? {...item, actual: Math.max(0, item.actual - removed)} : item;
      }),
    );
    chosen.forEach(tool => {
      const from =
        tool.mode === 'STOCK'
          ? 'Απόθεμα'
          : tool.mode === 'SET_MEMBER'
            ? `Set ${sets.find(item => item.id === tool.setId)?.barcode || ''}`
            : tool.department || 'Μεμονωμένο σε χρήση';
      addMovement({
        asset: `${tool.barcode} · ${tool.name}`,
        assetKind: 'TOOL',
        from,
        to: `Set ${target.barcode}`,
        status: 'Προσθήκη εργαλείου στη σύνθεση Σετ',
        by: currentUser.name,
      });
    });
    notify(tr('{0} εργαλεία προστέθηκαν στο {1}.', chosen.length, target.barcode));
  };
  /**
   * «Παραμονή ως έχει»: a Set that lost (or gained) instruments with no replacement keeps the ones it holds. Its
   * expected count and its template become what it has, so it no longer shows a shortage.
   */
  const keepSetComposition = (setId: string) => {
    if (!can('asset.composition.manage')) return;
    const target = sets.find(item => item.id === setId);
    if (!target) return;
    const members = tools.filter(tool => tool.setId === setId && tool.state !== 'RETIRED');
    if (members.length === target.expected) return;
    setSets(list =>
      list.map(item =>
        item.id === setId
          ? {
              ...item,
              expected: members.length,
              actual: members.length,
              ...(item.compositionTemplate?.length
                ? {compositionTemplate: templateAsHeld(item.compositionTemplate, members)}
                : {}),
            }
          : item,
      ),
    );
    addMovement({
      asset: `${target.barcode} · ${target.name}`,
      assetKind: 'SET',
      from: 'Σύνθεση Σετ',
      to: 'Σύνθεση Σετ',
      status: `Παραμονή ως έχει · σύνθεση ${target.expected} → ${members.length} εργαλεία`,
      by: currentUser.name,
    });
    notify(tr('{0}: η σύνθεση ορίστηκε σε {1} εργαλεία.', target.barcode, members.length));
  };
  const lifecycleAlerts = useMemo(
    () =>
      getLifecycleAlerts(
        sets,
        tools.filter(t => t.state !== 'RETIRED'),
        systemSettings.usageWarningThreshold,
      ),
    [sets, tools, systemSettings.usageWarningThreshold],
  );

  const configureUsageLimit = (kind: AssetKind, id: string, maxUses?: number, wearCheck?: boolean) => {
    if (!can('asset.usage.configure')) return;
    const normalized = normalizeUsageLimit(maxUses);
    // A wear check is for instruments with no limit.
    const wear = kind === 'TOOL' && !normalized && !!wearCheck;
    if (kind === 'SET') {
      setSets(list => list.map(item => (item.id === id ? {...item, maxUses: normalized, uses: item.uses || 0} : item)));
    } else {
      setTools(list =>
        list.map(item => (item.id === id ? {...item, maxUses: normalized, wearCheck: wear || undefined} : item)),
      );
    }
    notify(
      normalized
        ? tr('Ορίστηκε όριο {0} χρήσεων.', normalized)
        : wear
          ? tr('Οι χρήσεις μετρούν χωρίς όριο, με έλεγχο φθοράς.')
          : tr('Το όριο χρήσεων αφαιρέθηκε.'),
    );
  };
  /**
   * Corrects a limited-use Set's or instrument's recorded uses by one (a use counted by mistake, or one missed);
   * only who may set the usage limit (hospital admin, Sterilization supervisor, platform owner). Recorded.
   */
  const correctUses = (kind: AssetKind, id: string, delta: 1 | -1) => {
    if (!can('asset.usage.correct')) return;
    const asset = kind === 'SET' ? sets.find(item => item.id === id) : tools.find(item => item.id === id);
    if (!asset || !(asset.maxUses || ('wearCheck' in asset && asset.wearCheck)) || asset.state === 'RETIRED') return;
    const before = asset.uses || 0;
    const after = Math.min(asset.maxUses ?? Infinity, Math.max(0, before + delta));
    if (after === before) return;
    if (kind === 'SET') setSets(list => list.map(item => (item.id === id ? {...item, uses: after} : item)));
    else setTools(list => list.map(item => (item.id === id ? {...item, uses: after} : item)));
    addMovement({
      asset: `${asset.barcode} · ${asset.name}`,
      assetKind: kind,
      from: asset.department || '—',
      to: asset.department || '—',
      status: `${correctionText(before, after, asset.maxUses, 'Διόρθωση χρήσεων')} · ${currentUser.name}`,
      by: currentUser.name,
    });
    notify(
      asset.maxUses
        ? tr('{0}: χρήσεις {1}/{2} - υπόλοιπο {3}.', asset.barcode, after, asset.maxUses, asset.maxUses - after)
        : tr('{0}: χρήσεις {1} → {2}.', asset.barcode, before, after),
    );
  };
  /**
   * Sets how many uses were made (an instrument that was in use before the system, brought in with its uses, or one
   * counted wrongly); same people as the correction, recorded. What is left follows: the limit less the uses.
   */
  const recordUsage = (kind: AssetKind, id: string, change: {uses?: number}) => {
    if (!can('asset.usage.correct')) return;
    const asset = kind === 'SET' ? sets.find(item => item.id === id) : tools.find(item => item.id === id);
    if (!asset || !(asset.maxUses || ('wearCheck' in asset && asset.wearCheck)) || asset.state === 'RETIRED') return;
    const before = asset.uses || 0;
    const after =
      change.uses === undefined
        ? before
        : Math.min(asset.maxUses ?? Infinity, Math.max(0, Math.round(Number(change.uses) || 0)));
    if (after === before) return;
    if (kind === 'SET') setSets(list => list.map(item => (item.id === id ? {...item, uses: after} : item)));
    else setTools(list => list.map(item => (item.id === id ? {...item, uses: after} : item)));
    addMovement({
      asset: `${asset.barcode} · ${asset.name}`,
      assetKind: kind,
      from: asset.department || '—',
      to: asset.department || '—',
      status: `${correctionText(before, after, asset.maxUses, tr('Διόρθωση χρήσεων'))} · ${currentUser.name}`,
      by: currentUser.name,
    });
    notify(
      asset.maxUses
        ? tr('{0}: χρήσεις {1}/{2} - υπόλοιπο {3}.', asset.barcode, after, asset.maxUses, asset.maxUses - after)
        : tr('{0}: χρήσεις {1} → {2}.', asset.barcode, before, after),
    );
  };
  return {
    addToolsToSet,
    keepSetComposition,
    configureUsageLimit,
    correctUses,
    recordUsage,
    lifecycleAlerts,
    renameTools,
    syncCompositionNames,
    updateSet,
    updateTool,
  };
}
