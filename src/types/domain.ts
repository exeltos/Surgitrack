import type {UndoSnapshot} from '../core/movementUndo';
import type {CycleData, SimRun} from '../core/cycleSimulator';

export type AssetKind = 'SET' | 'TOOL';
export type AssetState =
  | 'IN_DEPARTMENT'
  | 'PENDING_STERILIZATION'
  | 'IN_WASHING'
  | 'IN_PREPARATION'
  | 'IN_PACKAGING'
  | 'IN_STERILIZATION'
  | 'AWAITING_RELEASE'
  | 'IN_STORAGE'
  | 'READY_FOR_PICKUP'
  | 'IN_STOCK'
  | 'SERVICE'
  | 'LOST'
  /** Out of use (e.g. no lives left); kept only as history for reports. */
  | 'RETIRED';
export type ToolMode = 'STANDALONE' | 'SET_MEMBER' | 'STOCK';
/** Who owns a Set or instrument: the hospital, a doctor, or someone else (named in ownerName). */
export type Ownership = 'HOSPITAL' | 'DOCTOR' | 'OTHER';
export interface AssetPhoto {
  id: string;
  name: string;
  /** The photo itself, or only a small preview when the full photo is in Storage (`path`). */
  dataUrl: string;
  /** The full photo in the hospital's Storage folder. */
  path?: string;
  createdAt: string;
}
export interface Tool {
  id: string;
  barcode: string;
  legacyBarcodes?: string[];
  code: string;
  name: string;
  department?: string;
  specialty: string;
  manufacturer?: string;
  mode: ToolMode;
  setId?: string;
  state: AssetState;
  maxUses?: number;
  /** Used with a wear check: no usage limit, but the uses are counted (and may be added by hand). */
  wearCheck?: boolean;
  /**
   * With a limit, used several times in one operation (a clip applier: each clip is a use): the dispatch asks how
   * many uses were made and records them all.
   */
  multiUse?: boolean;
  uses: number;
  sterilizations: number;
  serialNumber?: string;
  purchaseDate?: string;
  warrantyUntil?: string;
  cost?: number;
  notes?: string;
  imageUrl?: string;
  photos?: AssetPhoto[];
  /** Color marker: follow the Set's, its own (colorTapes), or none. */
  colorMode?: 'SET' | 'OWN' | 'NONE';
  colorTapes?: string[];
  ownership?: Ownership;
  ownerName?: string;
  retiredAt?: string;
  retiredReason?: string;
  /** When Sterilization acknowledged the out-of-use notice (the tool was physically removed). */
  retiredNoticeSeenAt?: string;
  retiredNoticeSeenBy?: string;
  /** The Studio import that created it (lets the whole import be undone). */
  importBatch?: string;
  /** Barcode of the Stock instrument that took its place in its Set. */
  replacedBy?: string;
  /** Sterile shelf life in months, chosen at Packaging & Labelling (the hospital default otherwise). */
  shelfLifeMonths?: number;
  /** Sterile until (YYYY-MM-DD): set at release, cleared when it goes back for reprocessing. */
  sterileUntil?: string;
  /** Sterilization (release) date (YYYY-MM-DD), kept with the expiry date. */
  sterilizedOn?: string;
  /** Time of the release that sterilized it (HH:MM, local). */
  sterilizedTime?: string;
}
export interface SetCompositionRequirement {
  code: string;
  name: string;
  quantity: number;
}
export interface SetAsset {
  id: string;
  barcode: string;
  legacyBarcodes?: string[];
  code: string;
  name: string;
  department: string;
  specialty: string;
  manufacturer?: string;
  compositionTemplate?: SetCompositionRequirement[];
  state: AssetState;
  expected: number;
  actual: number;
  patientCode?: string;
  category?: string;
  createdAt?: string;
  notes?: string;
  uses?: number;
  maxUses?: number;
  photos?: AssetPhoto[];
  /** Color marker: 1-3 tape ids in order. */
  colorTapes?: string[];
  ownership?: Ownership;
  ownerName?: string;
  /** The Studio import that created it (lets the whole import be undone). */
  importBatch?: string;
  /** Sterile shelf life in months, chosen at Packaging & Labelling (the hospital default otherwise). */
  shelfLifeMonths?: number;
  /** Sterile until (YYYY-MM-DD): set at release, cleared when it goes back for reprocessing. */
  sterileUntil?: string;
  /** Sterilization (release) date (YYYY-MM-DD), kept with the expiry date. */
  sterilizedOn?: string;
  /** Time of the release that sterilized it (HH:MM, local). */
  sterilizedTime?: string;
}
export type Asset = SetAsset | Tool;
export interface Movement {
  id: string;
  asset: string;
  assetKind: AssetKind;
  from: string;
  to: string;
  status: string;
  at: string;
  by: string;
  patientCode?: string;
  note?: string;
  /** The account the database recorded this entry under (set by the database, never by the device). */
  accountId?: string;
  /** What the movement changed, as it was before: lets it be undone (core/movementUndo). */
  undo?: UndoSnapshot;
  /** The movement this entry undoes. */
  undoes?: string;
  /** Recorded as a consequence of that movement (an instrument out of use at a dispatch): undone with it. */
  causedBy?: string;
  /** On an undo entry: the record (receipt, delivery, preparation, stage check) it cancels. */
  cancels?: string;
}
export interface Issue {
  id: string;
  asset: string;
  type: string;
  status: 'OPEN' | 'RESOLVED';
  created: string;
  department: string;
  note: string;
  photos?: AssetPhoto[];
  /** Who wrote the report (older reports have none). */
  reportedBy?: string;
  /** The admin who last corrected its text, and when. */
  editedBy?: string;
  editedAt?: string;
  /** When its type was corrected: the type it had before (who and when: editedBy, editedAt). */
  typeBefore?: string;
  /** Who closed it (the final assessment) and when (older reports have none). */
  resolvedBy?: string;
  resolvedAt?: string;
  /** How it was closed, when that is more than «resolved»: the instrument was withdrawn from use. */
  outcome?: 'RETIRED';
  /** How many later reports of the same item were written into this one while it was open. */
  additions?: number;
}
export type ReceiptCheckResult = 'OK' | 'MISSING' | 'DAMAGE' | 'OTHER';
export type ReceiptItemCheckStatus = 'OK' | 'PROBLEM';
export interface ReceiptItemCheck {
  toolId: string;
  barcode: string;
  status: ReceiptItemCheckStatus;
}
export interface ReceiptSetChecks {
  containerOk: boolean;
  compositionOk: boolean;
  visualOk: boolean;
}
export interface PreparationProcessChecks {
  cleanDry: boolean;
  functionIntegrity: boolean;
  assembly: boolean;
  packaging: boolean;
  labelIndicator: boolean;
}
export interface PreparationRecord {
  id: string;
  workflowVersion: number;
  assetId: string;
  assetKind: AssetKind;
  barcode: string;
  assetName: string;
  department: string;
  preparedByUserId: string;
  preparedByName: string;
  preparedByDepartment: string;
  at: string;
  toolIds: string[];
  checkedToolIds: string[];
  allOk: boolean;
  processChecks?: PreparationProcessChecks;
  note?: string;
}
export type SterilizationCycleResult = 'PASSED' | 'FAILED';
export type SterilizationIndicatorResult = 'PASS' | 'FAIL' | 'NOT_RECORDED';
export interface SterilizationCycleRecord {
  id: string;
  workflowVersion: number;
  loadId?: string;
  assetId: string;
  assetKind: AssetKind;
  barcode: string;
  assetName: string;
  department: string;
  sterilizer: string;
  cycleNumber: string;
  program: string;
  indicatorResult: SterilizationIndicatorResult;
  result: SterilizationCycleResult;
  note?: string;
  completedByUserId: string;
  completedByName: string;
  completedByDepartment: string;
  completedAt: string;
  toolIds: string[];
}
export type SterilizationReleaseDecision = 'RELEASED' | 'REPROCESS';
export type BiologicalIndicatorResult = 'NOT_REQUIRED' | 'PASS' | 'PENDING' | 'FAIL';
export interface SterilizationReleaseRecord {
  id: string;
  workflowVersion: number;
  loadId?: string;
  assetId: string;
  assetKind: AssetKind;
  barcode: string;
  assetName: string;
  department: string;
  cycleRecordId: string;
  cycleNumber: string;
  sterilizer: string;
  physicalParametersOk: boolean;
  chemicalIndicatorOk: boolean;
  packagingIntegrityOk: boolean;
  biologicalIndicatorResult: BiologicalIndicatorResult;
  decision: SterilizationReleaseDecision;
  note?: string;
  releasedByUserId: string;
  releasedByName: string;
  releasedByDepartment: string;
  releasedAt: string;
  /** The shelf life applied at release and the date it runs to (YYYY-MM-DD). */
  shelfLifeMonths?: number;
  sterileUntil?: string;
  sterilizedOn?: string;
  /** Time of the release that sterilized it (HH:MM, local). */
  sterilizedTime?: string;
}
export type ProcessLoadKind = 'WASHING' | 'STERILIZATION';
export type ProcessLoadStatus =
  'OPEN' | 'PASSED' | 'FAILED' | 'AWAITING_RELEASE' | 'RELEASED' | 'REPROCESS' | 'RECALLED';
export interface ProcessLoadItem {
  assetId: string;
  assetKind: AssetKind;
  barcode: string;
  assetName: string;
  department: string;
}
export interface ProcessLoadRecord {
  id: string;
  workflowVersion: number;
  kind: ProcessLoadKind;
  equipment: string;
  cycleNumber: string;
  program: string;
  status: ProcessLoadStatus;
  items: ProcessLoadItem[];
  chemicalIndicatorResult?: SterilizationIndicatorResult;
  biologicalIndicatorResult?: BiologicalIndicatorResult;
  physicalParametersOk?: boolean;
  packagingIntegrityOk?: boolean;
  /** A washing load: the highest temperature (°C) and the A0 value of the cycle, when they were recorded. */
  washTemperature?: number;
  washA0?: number;
  note?: string;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  completedAt?: string;
  /** When the cycle started, to the millisecond (epoch ms): the end of a timed cycle is counted from it. */
  startedAtMs?: number;
  /** When it went back into the sterilizer («Επιστροφή στον κλίβανο»): from then on it is ended by hand only. */
  reopenedAt?: string;
  releasedAt?: string;
  recalledAt?: string;
  recallReason?: string;
  /** A simulated cycle running in this load (Demo): the cycle's values come from the clock (core/cycleSimulator). */
  simulation?: SimRun;
  /** What the cycle measured, kept for the cycle report (a device's readings or the simulation's). */
  cycleData?: CycleData;
}
export interface ReceiptRecord {
  id: string;
  workflowVersion: number;
  batchId?: string;
  assetId: string;
  assetKind: AssetKind;
  barcode: string;
  assetName: string;
  fromDepartment: string;
  toDepartment: string;
  deliveredByUserId: string;
  deliveredByName: string;
  deliveredByDepartment: string;
  receivedByUserId: string;
  receivedByName: string;
  receivedByDepartment: string;
  at: string;
  note?: string;
  visibleDeviation?: boolean;
  departmentMismatch?: boolean;
  departmentMismatchReason?: string;
  expected?: number;
  actual?: number;
  checkPerformed?: boolean;
  checkedCount?: number;
  checkResult?: ReceiptCheckResult;
  checkNote?: string;
  itemChecks?: ReceiptItemCheck[];
  setChecks?: ReceiptSetChecks;
  /** The other party's signature for this handover (verify-handover), which the server checks. */
  handoverSignatureId?: string;
  /**
   * Set by the server when the record is saved: true when the other party confirmed with their own
   * password for this handover (verify-handover), false when not; absent on older records and until the
   * record syncs.
   */
  counterpartyVerified?: boolean;
}
export interface DeliveryRecord {
  id: string;
  workflowVersion: number;
  batchId?: string;
  assetId: string;
  assetKind: AssetKind;
  barcode: string;
  assetName: string;
  department: string;
  deliveredByUserId: string;
  deliveredByName: string;
  deliveredByDepartment: string;
  receivedByUserId: string;
  receivedByName: string;
  receivedByDepartment: string;
  at: string;
  note?: string;
  /** The other party's signature for this handover (verify-handover), which the server checks. */
  handoverSignatureId?: string;
  /**
   * Set by the server when the record is saved: true when the other party confirmed with their own
   * password for this handover (verify-handover), false when not; absent on older records and until the
   * record syncs.
   */
  counterpartyVerified?: boolean;
}

export interface WorkflowCheckpointRecord {
  id: string;
  workflowVersion: number;
  assetId: string;
  assetKind: AssetKind;
  barcode: string;
  assetName: string;
  department: string;
  stageId: 'WASHING' | 'PACKAGING' | 'STORAGE';
  checks: boolean[];
  note?: string;
  completedByUserId: string;
  completedByName: string;
  completedByDepartment: string;
  completedAt: string;
  /** At Packaging & Labelling: the sterile shelf life chosen (months). */
  shelfLifeMonths?: number;
}

export type RecallItemStatus = 'OUTSTANDING' | 'RETURNED' | 'REPROCESSING' | 'CLOSED';
export interface RecallCaseItem extends ProcessLoadItem {
  currentState: AssetState;
  patientCode?: string;
  status: RecallItemStatus;
  returnedAt?: string;
}
export interface RecallCase {
  id: string;
  loadId: string;
  cycleNumber: string;
  sterilizer: string;
  reason: string;
  openedAt: string;
  openedByUserId: string;
  openedByName: string;
  status: 'OPEN' | 'CLOSED';
  items: RecallCaseItem[];
  closedAt?: string;
}
export type PurchaseOrderStatus = 'OPEN' | 'ORDERED' | 'PARTIAL' | 'RECEIVED' | 'CANCELLED';
/** One instrument type to buy: how many, and which out-of-circulation instruments it replaces. */
export interface PurchaseOrderLine {
  code: string;
  name: string;
  manufacturer?: string;
  quantity: number;
  /** Pieces that have arrived so far (a partial receipt); the line is complete when it reaches `quantity`. */
  received?: number;
  /** Why it is needed: Service, Βλάβη, Απώλεια, Εκτός χρήσης… */
  reason?: string;
  toolIds: string[];
  barcodes: string[];
}
/** A purchase order for replacement instruments, recorded by Sterilization. */
export interface PurchaseOrder {
  id: string;
  number: string;
  status: PurchaseOrderStatus;
  supplier?: string;
  note?: string;
  lines: PurchaseOrderLine[];
  createdAt: string;
  createdByName: string;
  orderedAt?: string;
  receivedAt?: string;
  cancelledAt?: string;
  /** The new instruments put into Stock when the order arrived. */
  receivedBarcodes?: string[];
}

export type BinKind = 'SET' | 'TOOL' | 'LIBRARY' | 'COLOR_TAPE' | 'DEVICE' | 'ISSUE';
/** What a deletion keeps so it can be undone: the Set or instrument as it was, and the instruments with it. */
export interface BinPayload {
  set?: SetAsset;
  /** A Set's instruments as they were (or the one instrument deleted on its own). */
  tools: Tool[];
  /** The instruments were deleted too, rather than moved to Stock. */
  toolsDeleted: boolean;
  /** The Set an instrument deleted on its own belonged to. */
  parentSetId?: string;
  /** A Studio library record (department, specialty, manufacturer…) and the library it came from. */
  library?: {key: string; item: Record<string, unknown>};
  /** A problem report deleted by the hospital admin (a duplicate or a mistake). */
  issue?: Issue;
  /** A hospital colour tape. */
  colorTape?: Record<string, unknown>;
  /** A connected device with its newest readings (`readingsTotal` counts every reading it had). */
  device?: {device: Record<string, unknown>; readings: Record<string, unknown>[]; readingsTotal: number};
}
/** One deleted Set or instrument, kept in the recycle bin for 30 days. */
export interface BinEntry {
  id: string;
  kind: BinKind;
  label: string;
  detail?: string;
  payload: BinPayload;
  /** ISO time of the deletion. */
  deletedAt: string;
  deletedByName: string;
}
