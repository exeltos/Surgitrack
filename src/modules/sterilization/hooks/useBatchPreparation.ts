import {useState} from 'react';
import type {Tool} from '../../../types/domain';
import {isoDate, sterileUntil} from '../../../core/sterileExpiry';
import {departmentsOf} from '../batchDepartments';
import {printBarcodeLabels} from '../printUtils';
import type {useSterilizationState} from './useSterilizationState';
import type {useSterilizationQueues} from './useSterilizationQueues';
import type {useIssueReport} from './useIssueReport';

const noChecks = {cleanDry: false, functionIntegrity: false, assembly: false, packaging: false, labelIndicator: false};

/**
 * Mass composition of single instruments: several standalone instruments of one department checked once, each
 * recorded on its own (as if prepared one by one) and sent on to the sterilizer, with a barcode label for each when
 * wanted, all in one print. An instrument with an open report is left out: it is handled on its own.
 */
export function useBatchPreparation(
  p: ReturnType<typeof useSterilizationState> &
    ReturnType<typeof useSterilizationQueues> &
    Pick<ReturnType<typeof useIssueReport>, 'openIssueReport'>,
) {
  const {defaultShelfLife, issues, preparation, recordPreparation, stageEnabled, systemSettings} = p;
  const [batchPrepOpen, setBatchPrepOpen] = useState(false);
  const [batchPrepDepartment, setBatchPrepDepartment] = useState('');
  const [batchPrepSelected, setBatchPrepSelected] = useState<Set<string>>(new Set());
  const [batchPrepChecks, setBatchPrepChecks] = useState(noChecks);
  const [batchPrepShelfLife, setBatchPrepShelfLife] = useState<number>(defaultShelfLife);
  const [batchPrepNote, setBatchPrepNote] = useState('');
  const [batchPrepPrint, setBatchPrepPrint] = useState(true);
  /** The instrument whose details are open over the list (to report a problem found while checking). */
  const [batchPrepDetailId, setBatchPrepDetailId] = useState<string | null>(null);

  /** The single instruments waiting for composition. */
  const batchPrepTools = preparation.filter((row): row is Tool & {kind: 'TOOL'} => row.kind === 'TOOL');
  const batchPrepBlocked = (tool: Tool) =>
    issues.some(i => i.status === 'OPEN' && i.asset.startsWith(`${tool.barcode} `));
  const batchPrepDepartments = departmentsOf(batchPrepTools);
  /** The chosen department's instruments: those with an open report are shown, locked. */
  const batchPrepRows = batchPrepTools.filter(tool => tool.department === batchPrepDepartment);
  const batchPrepEligible = batchPrepRows.filter(tool => !batchPrepBlocked(tool));
  const batchPrepChosen = batchPrepEligible.filter(tool => batchPrepSelected.has(tool.id));
  const batchPrepChecksReady =
    batchPrepChecks.functionIntegrity &&
    batchPrepChecks.assembly &&
    (stageEnabled('WASHING') || batchPrepChecks.cleanDry) &&
    (stageEnabled('PACKAGING') || (batchPrepChecks.packaging && batchPrepChecks.labelIndicator));
  const batchPrepReady = batchPrepChosen.length > 0 && batchPrepChecksReady;

  const pickBatchPrepDepartment = (department: string) => {
    setBatchPrepDepartment(department);
    setBatchPrepSelected(
      new Set(batchPrepTools.filter(t => t.department === department && !batchPrepBlocked(t)).map(t => t.id)),
    );
  };
  /** Opens on the department with the most instruments ready to go, all of them selected. */
  const openBatchPrep = () => {
    const readyBy = batchPrepDepartments.map(d => ({
      ...d,
      ready: batchPrepTools.filter(t => t.department === d.name && !batchPrepBlocked(t)).length,
    }));
    const first = [...readyBy].sort((a, b) => b.ready - a.ready)[0];
    pickBatchPrepDepartment(first?.name || '');
    setBatchPrepChecks(noChecks);
    setBatchPrepShelfLife(defaultShelfLife);
    setBatchPrepNote('');
    setBatchPrepPrint(true);
    setBatchPrepDetailId(null);
    setBatchPrepOpen(true);
  };
  const closeBatchPrep = () => {
    setBatchPrepDetailId(null);
    setBatchPrepOpen(false);
  };
  const batchPrepDetail = batchPrepDetailId ? batchPrepRows.find(t => t.id === batchPrepDetailId) : undefined;
  /** A problem found while checking: the report form opens; once filed, the instrument is locked and left out. */
  const reportBatchPrepProblem = (id: string) => {
    setBatchPrepDetailId(null);
    p.openIssueReport('TOOL', id, 'Αποστείρωση · μαζική σύνθεση');
  };
  const toggleBatchPrepTool = (id: string) =>
    setBatchPrepSelected(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selectAllBatchPrep = () => setBatchPrepSelected(new Set(batchPrepEligible.map(t => t.id)));
  const clearBatchPrep = () => setBatchPrepSelected(new Set());

  const completeBatchPrep = () => {
    if (!batchPrepReady) return;
    const packagingLater = stageEnabled('PACKAGING');
    // The labels first: the print window must open on the click itself (a window opened later is blocked).
    if (batchPrepPrint)
      printBarcodeLabels(
        batchPrepChosen.map(tool => ({
          // Without a Packaging stage the label carries the sterilization date and the expiry it would have today.
          asset: packagingLater
            ? tool
            : {
                ...tool,
                sterilizedOn: isoDate(new Date()),
                sterileUntil: sterileUntil(new Date(), batchPrepShelfLife),
                shelfLifeMonths: batchPrepShelfLife,
              },
          kind: 'TOOL' as const,
        })),
        systemSettings.label,
      );
    for (const tool of batchPrepChosen)
      recordPreparation('TOOL', tool.id, {
        toolIds: [tool.id],
        checkedToolIds: [tool.id],
        allOk: true,
        processChecks: batchPrepChecks,
        shelfLifeMonths: packagingLater ? undefined : batchPrepShelfLife,
        note: ['Μαζική σύνθεση μεμονωμένων', batchPrepNote.trim()].filter(Boolean).join(' · '),
      });
    setBatchPrepOpen(false);
  };

  return {
    batchPrepOpen,
    batchPrepDepartment,
    batchPrepDepartments,
    batchPrepRows,
    batchPrepEligible,
    batchPrepChosen,
    batchPrepSelected,
    batchPrepChecks,
    batchPrepChecksReady,
    batchPrepReady,
    batchPrepShelfLife,
    batchPrepNote,
    batchPrepPrint,
    batchPrepTools,
    batchPrepBlocked,
    batchPrepDetail,
    setBatchPrepDetailId,
    reportBatchPrepProblem,
    openBatchPrep,
    closeBatchPrep,
    pickBatchPrepDepartment,
    toggleBatchPrepTool,
    selectAllBatchPrep,
    clearBatchPrep,
    completeBatchPrep,
    setBatchPrepChecks,
    setBatchPrepShelfLife,
    setBatchPrepNote,
    setBatchPrepPrint,
  };
}
