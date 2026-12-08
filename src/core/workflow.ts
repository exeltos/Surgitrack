export type WorkflowStageId =
  'RECEIPT' | 'WASHING' | 'PREPARATION' | 'PACKAGING' | 'STERILIZATION' | 'RELEASE' | 'STORAGE' | 'DELIVERY';
export type WorkflowStageConfig = {
  id: WorkflowStageId;
  enabled: boolean;
  locked: boolean;
  labelEl: string;
  labelEn: string;
  descriptionEl: string;
  descriptionEn: string;
  checksEl: string[];
  checksEn: string[];
};
export type SterilizationReleasePolicy = {
  requireChemicalIndicator: boolean;
  biologicalIndicator: 'OPTIONAL' | 'REQUIRED' | 'NOT_REQUIRED';
  allowReleaseWhileBiPending: boolean;
};
export type SterilizationReceiptPolicy = {
  countSetsAtReceipt: boolean;
  /** Receipt from someone of another department: allowed with a written reason (else refused). */
  allowCrossDepartmentHandover: boolean;
  /** Delivery to someone of another department: allowed with a written reason (else refused). */
  allowCrossDepartmentDelivery?: boolean;
  /** Departments whose people hand over at receipt for any department, with no reason asked (see handoverPolicy). */
  receiptExemptDepartments?: string[];
  /** Departments whose people receive at delivery for any department, with no reason asked. */
  deliveryExemptDepartments?: string[];
};
/**
 * Washing goes through a washer load (washer, cycle and program recorded for every item). Washing an item
 * without one (manual cleaning) is offered only where the hospital allows it.
 */
export type SterilizationWashingPolicy = {allowWithoutWasher: boolean};
export type SterilizationWorkflowConfig = {
  profileName: string;
  version: number;
  updatedAt: string;
  updatedBy?: string;
  receiptPolicy: SterilizationReceiptPolicy;
  releasePolicy: SterilizationReleasePolicy;
  /** Absent in workflows saved before it: washing without a washer is then not allowed. */
  washingPolicy?: SterilizationWashingPolicy;
  stages: WorkflowStageConfig[];
};

export const defaultSterilizationWorkflow: SterilizationWorkflowConfig = {
  profileName: 'Πλήρης ροή',
  version: 1,
  updatedAt: '',
  receiptPolicy: {countSetsAtReceipt: false, allowCrossDepartmentHandover: true},
  releasePolicy: {requireChemicalIndicator: false, biologicalIndicator: 'OPTIONAL', allowReleaseWhileBiPending: false},
  washingPolicy: {allowWithoutWasher: false},
  stages: [
    {
      id: 'RECEIPT',
      enabled: true,
      locked: true,
      labelEl: 'Παραλαβή',
      labelEn: 'Receipt',
      descriptionEl: 'Φυσική παραλαβή, αλυσίδα φύλαξης και δήλωση τυχόν εμφανούς απόκλισης.',
      descriptionEn: 'Physical receipt, chain of custody and declaration of any visible deviation.',
      checksEl: ['Ταυτοποίηση παραδίδοντα', 'Επιβεβαίωση εμφανούς απόκλισης'],
      checksEn: ['Sender identification', 'Visible deviation confirmation'],
    },
    {
      id: 'WASHING',
      enabled: true,
      locked: false,
      labelEl: 'Καθαρισμός',
      labelEn: 'Cleaning',
      descriptionEl: 'Τεκμηρίωση ολοκλήρωσης καθαρισμού / θερμικής ή άλλης απολύμανσης.',
      descriptionEn: 'Document completion of cleaning and thermal or other disinfection.',
      checksEl: [
        'Ο κύκλος καθαρισμού/απολύμανσης ολοκληρώθηκε',
        'Το φορτίο είναι οπτικά καθαρό',
        'Καταγράφηκε τυχόν απόκλιση',
      ],
      checksEn: ['Cleaning/disinfection cycle completed', 'Load is visually clean', 'Any deviation was documented'],
    },
    {
      id: 'PREPARATION',
      enabled: true,
      locked: false,
      labelEl: 'Σύνθεση',
      labelEn: 'Assembly',
      descriptionEl: 'Έλεγχος εργαλείων, σύνθεση Σετ και διαχείριση αποκλίσεων.',
      descriptionEn: 'Instrument inspection, Set assembly and deviation management.',
      checksEl: ['Έλεγχος λειτουργικότητας', 'Επιβεβαίωση σύνθεσης'],
      checksEn: ['Function check', 'Set contents check'],
    },
    {
      id: 'PACKAGING',
      enabled: true,
      locked: false,
      labelEl: 'Συσκευασία',
      labelEn: 'Packaging',
      descriptionEl: 'Έλεγχος περιέκτη / συστήματος στείρου φραγμού, σήμανσης και δείκτη.',
      descriptionEn: 'Check the container / sterile barrier system, labelling and indicator.',
      checksEl: [
        'Κατάλληλη και ακέραιη συσκευασία',
        'Σωστή σήμανση / ιχνηλασιμότητα',
        'Τοποθέτηση κατάλληλου χημικού δείκτη',
      ],
      checksEn: ['Suitable intact packaging', 'Correct label / traceability', 'Appropriate chemical indicator placed'],
    },
    {
      id: 'STERILIZATION',
      enabled: true,
      locked: true,
      labelEl: 'Φόρτωση',
      labelEn: 'Loading',
      descriptionEl: 'Επιλογή κλιβάνου, φορτίου και προγράμματος· όλα τα Σετ και εργαλεία μπαίνουν μαζί σε έναν κύκλο.',
      descriptionEn: 'Choose the sterilizer, load and programme; all Sets and instruments go into one cycle together.',
      checksEl: ['Καταγραφή κύκλου'],
      checksEn: ['Cycle record'],
    },
    {
      id: 'RELEASE',
      enabled: true,
      // Every sterilizer load ends here: indicators and approval before anything goes back to a department.
      locked: true,
      labelEl: 'Αποδέσμευση',
      labelEn: 'Release',
      descriptionEl: 'Υποχρεωτικός έλεγχος δεικτών και έγκριση πριν την παράδοση.',
      descriptionEn: 'Required indicator check and approval before delivery.',
      checksEl: ['Παράμετροι κύκλου αποδεκτές', 'Χημικός δείκτης αποδεκτός', 'Συσκευασία στεγνή και ακέραιη'],
      checksEn: ['Cycle parameters acceptable', 'Chemical indicator acceptable', 'Packaging dry and intact'],
    },
    {
      id: 'STORAGE',
      enabled: false,
      locked: false,
      labelEl: 'Αποθήκευση',
      labelEn: 'Storage',
      descriptionEl: 'Προαιρετικός έλεγχος ασφαλούς αποθήκευσης πριν την παράδοση.',
      descriptionEn: 'Optional safe-storage check before delivery.',
      checksEl: ['Κατάλληλη θέση αποθήκευσης', 'Ακεραιότητα συσκευασίας διατηρείται'],
      checksEn: ['Suitable storage location', 'Packaging integrity maintained'],
    },
    {
      id: 'DELIVERY',
      enabled: true,
      locked: true,
      labelEl: 'Παράδοση',
      labelEn: 'Delivery',
      descriptionEl: 'Ταυτοποίηση παραλαμβάνοντα και ολοκλήρωση της αλυσίδας φύλαξης.',
      descriptionEn: 'Receiver identification and chain-of-custody completion.',
      checksEl: ['Ταυτοποίηση παραλαμβάνοντα'],
      checksEn: ['Receiver identification'],
    },
  ],
};

/**
 * Stage names a hospital never changed itself: each stage has one short name everywhere now, so a saved
 * workflow still carrying an earlier default name takes the current one. A name the hospital gave itself stays.
 */
const OLD_DEFAULT_LABELS: Partial<Record<WorkflowStageId, string[]>> = {
  WASHING: ['Καθαρισμός & Απολύμανση'],
  PREPARATION: ['Έλεγχος & Σύνθεση'],
  PACKAGING: ['Συσκευασία & Σήμανση'],
  STERILIZATION: ['Αποστείρωση', 'Φόρτωση κλιβάνου'],
  RELEASE: ['Αποδέσμευση φορτίου'],
  DELIVERY: ['Παράδοση στο Τμήμα'],
};
/**
 * A workflow saved before the stage was renamed keeps its old wording only where the hospital renamed it. Stage descriptions still in their
 * old default wording (English terms since put in Greek) take the current default, and only those.
 */
const OLD_DESCRIPTIONS_EL = new Set([
  'Έλεγχος περιέκτη / sterile barrier, σήμανσης και δείκτη.',
  'Ταυτοποίηση παραλαμβάνοντα και ολοκλήρωση chain of custody.',
  'Φυσική παραλαβή, αλυσίδα παράδοσης και δήλωση τυχόν εμφανής απόκλισης.',
  'Έλεγχος περιέκτη / αποστειρωμένης συσκευασίας, σήμανσης και δείκτη.',
]);
/** Checks still in an earlier default wording, with the current one. */
const OLD_CHECKS_EL: Record<string, string> = {'Επιβεβαίωση εμφανής απόκλισης': 'Επιβεβαίωση εμφανούς απόκλισης'};
const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
export const upgradeWorkflowLabels = (workflow: SterilizationWorkflowConfig): SterilizationWorkflowConfig => {
  const defaultOf = (stage: WorkflowStageConfig) =>
    defaultSterilizationWorkflow.stages.find(item => item.id === stage.id);
  const oldLabel = (stage: WorkflowStageConfig) => !!OLD_DEFAULT_LABELS[stage.id]?.includes(stage.labelEl);
  // Load release is required: a saved workflow that left it off (or unlocked) gets it back on and locked.
  const releaseOff = (stage: WorkflowStageConfig) => stage.id === 'RELEASE' && (!stage.enabled || !stage.locked);
  const oldDescription = (stage: WorkflowStageConfig) => OLD_DESCRIPTIONS_EL.has(stage.descriptionEl);
  const oldChecks = (stage: WorkflowStageConfig) => stage.checksEl?.some(check => check in OLD_CHECKS_EL);
  // English of a description or of checks the hospital kept in the default Greek: the current default English.
  const oldEnglish = (stage: WorkflowStageConfig) => {
    const fresh = defaultOf(stage);
    return (
      !!fresh &&
      ((stage.descriptionEl === fresh.descriptionEl && stage.descriptionEn !== fresh.descriptionEn) ||
        (!!stage.checksEl &&
          sameList(stage.checksEl, fresh.checksEl) &&
          !sameList(stage.checksEn || [], fresh.checksEn)))
    );
  };
  if (
    !workflow.stages?.some(
      stage => oldLabel(stage) || releaseOff(stage) || oldDescription(stage) || oldChecks(stage) || oldEnglish(stage),
    )
  )
    return workflow;
  return {
    ...workflow,
    stages: workflow.stages.map(stage => {
      const fresh = defaultOf(stage);
      // «Αποστείρωση» was the sterilizer stage's first name: its description changed with it.
      const renamed =
        fresh && oldLabel(stage)
          ? {
              ...stage,
              labelEl: fresh.labelEl,
              labelEn: fresh.labelEn,
              ...(stage.labelEl === 'Αποστείρωση'
                ? {descriptionEl: fresh.descriptionEl, descriptionEn: fresh.descriptionEn}
                : {}),
            }
          : stage;
      const upgraded = releaseOff(renamed) ? {...renamed, enabled: true, locked: true} : renamed;
      const current = defaultSterilizationWorkflow.stages.find(item => item.id === stage.id);
      const described =
        oldDescription(stage) && current
          ? {...upgraded, descriptionEl: current.descriptionEl, descriptionEn: current.descriptionEn}
          : upgraded;
      const checked = oldChecks(described)
        ? {...described, checksEl: described.checksEl.map(check => OLD_CHECKS_EL[check] ?? check)}
        : described;
      if (!current) return checked;
      return {
        ...checked,
        ...(checked.descriptionEl === current.descriptionEl ? {descriptionEn: current.descriptionEn} : {}),
        ...(checked.checksEl && sameList(checked.checksEl, current.checksEl) ? {checksEn: [...current.checksEn]} : {}),
      };
    }),
  };
};

export const workflowStageState: Record<WorkflowStageId, string> = {
  RECEIPT: 'PENDING_STERILIZATION',
  WASHING: 'IN_WASHING',
  PREPARATION: 'IN_PREPARATION',
  PACKAGING: 'IN_PACKAGING',
  STERILIZATION: 'IN_STERILIZATION',
  RELEASE: 'AWAITING_RELEASE',
  STORAGE: 'IN_STORAGE',
  DELIVERY: 'READY_FOR_PICKUP',
};

/**
 * Given the facility's configured stage list and the stage that was just completed,
 * returns the asset state for the next *enabled* stage in sequence (disabled stages
 * are skipped). Falls back to 'READY_FOR_PICKUP' once there is no further enabled
 * stage after `stageId` — i.e. the asset is ready for department delivery.
 */
export function nextStateAfter(stages: readonly WorkflowStageConfig[], stageId: WorkflowStageId): string {
  const index = stages.findIndex(stage => stage.id === stageId);
  const next = stages.slice(index + 1).find(stage => stage.enabled);
  return next ? workflowStageState[next.id] : 'READY_FOR_PICKUP';
}

/**
 * The state an item is handled in. An item left in a stage that has since been turned off (e.g. in packaging
 * when the hospital no longer packs separately) is handled by the next enabled stage, so nothing stays stuck in a
 * stage no screen shows and no stage step (e.g. the sterile duration) is asked twice.
 */
export function effectiveState(stages: readonly WorkflowStageConfig[], state: string): string {
  const stage = stages.find(item => workflowStageState[item.id] === state);
  return !stage || stage.enabled ? state : nextStateAfter(stages, stage.id);
}

/**
 * Returns the asset state an item should return to when a load fails release/QA and
 * must be reprocessed. This is always the first enabled stage after RECEIPT (never
 * RECEIPT itself, since the item never physically left the facility), falling back to
 * 'IN_PREPARATION' if every intermediate stage has been disabled by facility policy.
 */
export function reprocessState(stages: readonly WorkflowStageConfig[]): string {
  const next = stages.filter(stage => stage.enabled).find(stage => stage.id !== 'RECEIPT');
  return next ? workflowStageState[next.id] : 'IN_PREPARATION';
}

export type SterilizationWorkflowVersion = {
  id: string;
  version: number;
  profileName: string;
  effectiveFrom: string;
  changedBy: string;
  changeReason?: string;
  snapshot: SterilizationWorkflowConfig;
};
