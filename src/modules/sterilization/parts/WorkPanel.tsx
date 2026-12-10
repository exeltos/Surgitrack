import {displayAssetName} from '../../../core/demoNames';
import {shortCycleNumber} from '../../../core/cycleNumber';
import {useHasModule} from '../../../data/cloud/modulesContext';
import {statusLabel} from '../../../components/ui/statusLabel';
import SortHeader from '../../../components/ui/SortHeader';
import {useTableSort} from '../../../components/ui/useTableSort';
import {loadLabel} from '../../../core/loadLabel';
import {signatureExempt} from '../../../core/handoverPolicy';
import {latestDispatches} from '../../../core/electronicDispatch';
import {useSurgi} from '../../../store/SurgiStore';
import {useLibraries} from '../../../core/LibraryStore';
import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import AssetTypeIcon from '../../../components/assets/AssetTypeIcon';
import {
  CheckCircle2,
  Hourglass,
  ScanBarcode,
  PackageCheck,
  Flame,
  TriangleAlert,
  ArrowRight,
  Box,
  UserRoundCheck,
  ShieldCheck,
  Layers3,
  Printer,
  Undo2,
  Activity,
  RotateCcw,
} from 'lucide-react';
import {tr, trc, trData} from '../../../i18n';
import type {SterilizationPageState} from '../useSterilizationPage';
import type {SterilizationRow} from '../sterilizationTypes';
import SterilizerLoads from './SterilizerLoads';
import SterilizerTests from './SterilizerTests';
import {reprocessReason, type ReprocessReason} from '../../../core/reprocessReason';
import StageReturnModal from './StageReturnModal';
import {askConfirm} from '../../../components/ui/confirmService';
import {openIssuesByBarcode} from '../../../core/openIssuesByBarcode';

const CHECK_LABEL: Record<NonNullable<ReprocessReason['failedChecks']>[number], string> = {
  PHYSICAL: 'φυσικές παράμετροι',
  CHEMICAL: 'χημικός δείκτης',
  PACKAGING: 'ακεραιότητα συσκευασίας',
  BIOLOGICAL: 'βιολογικός δείκτης',
};
/** What the tooltip says about why the item must be processed again. */
const reprocessText = (again: ReprocessReason) =>
  again.kind === 'CYCLE_FAILED'
    ? tr('Ο κύκλος απέτυχε: το αντικείμενο περνά ξανά από πλύση, έλεγχο και συσκευασία.')
    : again.kind === 'RECALLED'
      ? tr('Το φορτίο ανακλήθηκε: το αντικείμενο περνά ξανά από πλύση, έλεγχο και συσκευασία.')
      : again.failedChecks?.length
        ? tr(
            'Δεν αποδεσμεύτηκε ({0}): περνά ξανά από πλύση, έλεγχο και συσκευασία.',
            again.failedChecks.map(c => tr(CHECK_LABEL[c])).join(', '),
          )
        : tr('Δεν αποδεσμεύτηκε: περνά ξανά από πλύση, έλεγχο και συσκευασία.');

export default function WorkPanel({s}: {s: SterilizationPageState}) {
  const {counts, stageReturnInfo, sterilizationCycles, sterilizationReleases, processLoads, movements} = useSurgi();
  const receiptPolicy = useLibraries().sterilizationWorkflow.receiptPolicy;
  // Who sent each item electronically, gathered once from the history (each row then looks itself up).
  const dispatches = useMemo(() => latestDispatches(movements), [movements]);
  const [returning, setReturning] = useState<{
    kind: SterilizationRow['kind'];
    id: string;
    barcode: string;
    name: string;
  }>();
  const washWithoutWasher = !!useLibraries().sterilizationWorkflow.washingPolicy?.allowWithoutWasher;
  const {
    awaitingLoads,
    incoming,
    issues,
    openCheckpoint,
    openDelivery,
    openDeliveryBatch,
    openLoad,
    openLoadRelease,
    openPreparation,
    openReceipt,
    openReceiptBatch,
    openRelease,
    processing,
    queue,
    queueStageLabel,
    ready,
    recallCases,
    recallLoad,
    releasedLoads,
    rows,
    washing,
    washLoads,
    openWashFinish,
  } = s;
  // Each row's open issues, from one pass over them (not the whole list once per row).
  const openIssuesOf = useMemo(() => openIssuesByBarcode(issues), [issues]);
  // Before the sterilizer, an item that came back from a failed cycle or a load not released says so.
  const showsReprocess = ['WASHING', 'PREP', 'PACKAGING', 'PROCESS'].includes(queue);
  // A loading queue (washer or sterilizer): every item is picked by default; unticking leaves one out of the load.
  const picking = queue === 'WASHING' || queue === 'PROCESS';
  const [left, setLeft] = useState<Set<string>>(new Set());
  // Another queue starts with everything picked again.
  useEffect(() => setLeft(new Set()), [queue]);
  const keyOf = (x: {kind: string; id: string}) => `${x.kind}:${x.id}`;
  // Washing: the items in the washer (under their load, until «Ολοκλήρωση πλύσης») are not loaded again.
  const washLoadOf = new Map<string, (typeof washLoads)[number]>(
    washLoads.flatMap(load => load.items.map(item => [`${item.assetKind}:${item.assetId}`, load] as const)),
  );
  const freeRows = rows.filter(x => !washLoadOf.has(keyOf(x)));
  const pickedKeys = freeRows.map(keyOf).filter(key => !left.has(key));
  const withTests = useHasModule('EQUIPMENT_TESTS');
  const order = useTableSort(rows, {
    name: x => x.name,
    department: x => trData(x.department),
    specialty: x => trData(x.specialty),
    state: x => statusLabel(x.state),
  });
  const toggleLeft = (key: string) =>
    setLeft(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  // Assets that sit in a load waiting for release; a record without a load keeps its own release button.
  const inLoad = new Set(awaitingLoads.flatMap(load => load.items.map(item => `${item.assetKind}:${item.assetId}`)));
  // Release: the rows under their load (one block each), then the items released on their own.
  const loadIdOf = new Map<string, string>(
    awaitingLoads.flatMap(load => load.items.map(item => [`${item.assetKind}:${item.assetId}`, load.id] as const)),
  );
  type Row = (typeof order.rows)[number];
  // Receipt and delivery list their rows under each department's heading.
  const byDepartment = queue === 'READY' || queue === 'INCOMING';
  type WashLoad = (typeof washLoads)[number];
  const listed: Array<
    | {load: (typeof awaitingLoads)[number]}
    | {washLoad: WashLoad; items: Row[]}
    | {waiting: Row[]}
    | {department: string; items: Row[]}
    | {x: Row}
  > =
    queue === 'WASHING' && washLoads.length
      ? // Washing with loads in the washer: each load with its items, then what waits to be loaded.
        [
          ...washLoads.flatMap(washLoad => {
            const its = order.rows.filter(x => washLoadOf.get(keyOf(x))?.id === washLoad.id);
            return its.length ? [{washLoad, items: its}, ...its.map(x => ({x}))] : [];
          }),
          ...(() => {
            const waiting = order.rows.filter(x => !washLoadOf.has(keyOf(x)));
            return waiting.length ? [{waiting}, ...waiting.map(x => ({x}))] : [];
          })(),
        ]
      : queue === 'READY' || queue === 'INCOMING'
        ? // Receipt and delivery: the rows under their department (a handover is with one), in the order the list is
          // sorted.
          [...new Set(order.rows.map(x => x.department || ''))].flatMap(department => {
            const its = order.rows.filter(x => (x.department || '') === department);
            return [{department, items: its}, ...its.map(x => ({x}))];
          })
        : queue === 'RELEASE'
          ? [
              ...awaitingLoads.flatMap(load => {
                const its = order.rows.filter(x => loadIdOf.get(keyOf(x)) === load.id);
                return its.length ? [{load}, ...its.map(x => ({x}))] : [];
              }),
              ...order.rows.filter(x => !loadIdOf.has(keyOf(x))).map(x => ({x})),
            ]
          : order.rows.map(x => ({x}));
  const contentOf = (kinds: string[]) => {
    const sets = kinds.filter(kind => kind === 'SET').length;
    const tools = kinds.length - sets;
    return [
      sets === 1 ? tr('1 Σετ') : sets ? tr('{0} Σετ', sets) : '',
      tools === 1 ? tr('{0} εργαλείο', tools) : tools ? tr('{0} εργαλεία', tools) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
  // The status column speaks only when a row has something to say (an open report, a reprocess): otherwise it is
  // left out and the specialty takes its room.
  const noStatus =
    queue !== 'INCOMING' &&
    !order.rows.some(
      x =>
        openIssuesOf(x.barcode).length > 0 ||
        (showsReprocess &&
          !!reprocessReason(x.id, sterilizationCycles, sterilizationReleases, processLoads, recallCases)),
    );
  return (
    <div
      className={`ster-work-panel ${queue === 'INCOMING' ? 'receipt-queue-panel' : ''}${noStatus ? ' no-status' : ''}${
        queue === 'READY' ? ' by-department' : ''
      }`}
    >
      {/* The stage and its count are in the step bar above: this row only holds the stage's actions. */}
      <div className="ster-panel-head">
        <div className="ster-panel-head-actions" data-tour="ster-panel-actions">
          {queue === 'INCOMING' && (
            <>
              {incoming.length > 0 && (
                <button
                  className="primary compact"
                  title={tr(
                    'Γρήγορη φυσική παραλαβή · δήλωση εμφανούς απόκλισης · προαιρετική καταμέτρηση βάσει πολιτικής.',
                  )}
                  onClick={() => openReceiptBatch()}
                >
                  <ScanBarcode size={15} /> {tr('Μαζική παραλαβή')}
                </button>
              )}
            </>
          )}
          {queue === 'WASHING' && washing.length > 0 && (
            <>
              <span className="ster-hint">{tr('Επιλέξτε τι μπαίνει στο πλυντήριο και φορτώστε τα μαζί.')}</span>
              <button
                className="ster-pick-all"
                onClick={() =>
                  setLeft(pickedKeys.length === freeRows.length ? new Set(freeRows.map(keyOf)) : new Set())
                }
              >
                {pickedKeys.length === freeRows.length ? tr('Αποεπιλογή όλων') : tr('Επιλογή όλων')}
              </button>
              <button
                className="primary compact"
                disabled={!pickedKeys.length}
                onClick={() => openLoad('WASHING', pickedKeys)}
              >
                <Layers3 size={15} /> {tr('Φόρτωση πλυντηρίου')} · {pickedKeys.length}
              </button>
            </>
          )}
          {queue === 'PREP' && (
            <>
              <span className="ster-hint">{tr('Έλεγχος λειτουργικότητας, σύνθεση και διαχείριση αποκλίσεων.')}</span>
              {s.batchPrepTools.length >= 2 && (
                <button className="primary compact" onClick={s.openBatchPrep}>
                  <Layers3 size={15} /> {tr('Μαζική σύνθεση μεμονωμένων')} · {s.batchPrepTools.length}
                </button>
              )}
            </>
          )}
          {queue === 'PACKAGING' && (
            <span className="ster-hint">
              {tr('Έλεγχος συσκευασίας αποστείρωσης, σήμανσης και δείκτη πριν τον κύκλο.')}
            </span>
          )}
          {queue === 'PROCESS' && processing.length > 0 && (
            <>
              <span className="ster-hint">{tr('Επιλέξτε τι μπαίνει στον κλίβανο και φορτώστε τα σε έναν κύκλο.')}</span>
              <button
                className="ster-pick-all"
                onClick={() => setLeft(pickedKeys.length === rows.length ? new Set(rows.map(keyOf)) : new Set())}
              >
                {pickedKeys.length === rows.length ? tr('Αποεπιλογή όλων') : tr('Επιλογή όλων')}
              </button>
              <button
                className="primary compact"
                disabled={!pickedKeys.length}
                onClick={() => openLoad('STERILIZATION', pickedKeys)}
              >
                <Flame size={15} /> {tr('Φόρτωση κλιβάνου')} · {pickedKeys.length}
              </button>
            </>
          )}
          {queue === 'STORAGE' && (
            <span className="ster-hint">{tr('Προαιρετικός έλεγχος ασφαλούς αποθήκευσης πριν την παράδοση.')}</span>
          )}
          {queue === 'READY' && ready.length > 0 && (
            <>
              <span className="ster-hint">{tr('Παράδοση στο τμήμα με υπογραφή του παραλήπτη.')}</span>
              <button className="primary compact" onClick={() => openDeliveryBatch()}>
                <ScanBarcode size={15} /> {tr('Μαζική παράδοση')}
              </button>
            </>
          )}
          {queue === 'RELEASE' && (
            <>
              <span className="ster-hint">
                {tr('Αποδέσμευση ανά φορτίο με ενιαία τεκμηρίωση CI/BI και φυσικών παραμέτρων.')}
              </span>
            </>
          )}
        </div>
      </div>
      {queue === 'RELEASE' && recallCases.some(item => item.status === 'OPEN') && (
        <details className="released-loads" open>
          <summary>
            {tr('Ενεργές ανακλήσεις') + ' · '}
            {recallCases.filter(item => item.status === 'OPEN').length}
          </summary>
          <div>
            {recallCases
              .filter(item => item.status === 'OPEN')
              .map(recall => (
                <div key={recall.id}>
                  <span>
                    <b>{recall.id}</b> {tr('· φορτίο') + ' '}
                    {recall.loadId} · {recall.items.filter(item => item.status !== 'CLOSED').length} {tr('εκκρεμή')}
                    <small style={{display: 'block'}}>{recall.reason}</small>
                  </span>
                  <span>
                    {recall.items.filter(item => item.status === 'OUTSTANDING').length} {tr('προς επιστροφή')}
                  </span>
                </div>
              ))}
          </div>
        </details>
      )}
      {/* Released loads (recall, pending biological indicators) at the top of the stage, not under the list. */}
      {queue === 'RELEASE' && releasedLoads.length > 0 && (
        <details
          className="released-loads"
          open={releasedLoads.some(load => load.biologicalIndicatorResult === 'PENDING') || undefined}
        >
          <summary>
            {tr('Πρόσφατα αποδεσμευμένα φορτία · δυνατότητα ανάκλησης')}
            {releasedLoads.some(load => load.biologicalIndicatorResult === 'PENDING') &&
              ` · ${tr('{0} με βιολογικό σε αναμονή', releasedLoads.filter(load => load.biologicalIndicatorResult === 'PENDING').length)}`}
          </summary>
          <div>
            {releasedLoads.map(load => (
              <div key={load.id}>
                <span>
                  <b>{loadLabel(load)}</b> · {load.items.length} {tr('αντικείμενα')}
                </span>
                <span className="released-load-actions">
                  {load.biologicalIndicatorResult === 'PENDING' && (
                    <>
                      <span className="released-load-bi">{tr('Βιολογικός σε αναμονή')}</span>
                      <button className="bi-pass" onClick={() => s.recordBiologicalResult(load.id, 'PASS')}>
                        <CheckCircle2 size={14} /> {tr('BI επιτυχής')}
                      </button>
                      <button
                        className="bi-fail"
                        onClick={() =>
                          void askConfirm({
                            title: tr('BI ανεπιτυχής'),
                            message: tr(
                              'Ανεπιτυχής βιολογικός δείκτης: όλο το φορτίο {0} θα ανακληθεί. Συνέχεια;',
                              load.cycleNumber,
                            ),
                            confirmLabel: tr('Ανάκληση φορτίου'),
                            danger: true,
                          }).then(sure => sure !== false && s.recordBiologicalResult(load.id, 'FAIL'))
                        }
                      >
                        <TriangleAlert size={14} /> {tr('BI ανεπιτυχής')}
                      </button>
                    </>
                  )}
                  <button onClick={() => s.printLoadForm(load.id)}>
                    <Printer size={14} /> {tr('Έντυπο')}
                  </button>
                  {load.cycleData && (
                    <button onClick={() => s.printCycle(load.id)}>
                      <Activity size={14} /> {tr('Αναφορά κύκλου')}
                    </button>
                  )}
                  <button onClick={() => recallLoad(load.id)}>
                    <TriangleAlert size={14} /> {tr('Ανάκληση')}
                  </button>
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
      {withTests && queue === 'PROCESS' && <SterilizerTests />}
      {withTests && queue === 'WASHING' && <SterilizerTests equipment="washers" />}
      {queue === 'IN_STERILIZER' ? (
        // The cycle ends where the load is: «Τέλος κύκλου» or «Αποτυχία κύκλου» on its row.
        <SterilizerLoads
          loads={s.runningLoads}
          canFinish={s.can('sterilization.cycle')}
          onFinish={(id, result) => s.finishProcessLoad(id, result)}
          onReport={s.printCycle}
        />
      ) : rows.length === 0 ? (
        <div className="empty ster-empty">
          <PackageCheck size={32} />
          <strong>{tr('Δεν υπάρχουν εγγραφές σε αυτό το στάδιο')}</strong>
          <span>{tr('Η ουρά θα ενημερωθεί όταν πραγματοποιηθεί νέα κίνηση.')}</span>
        </div>
      ) : (
        <>
          <div className="ster-list-head">
            <span>
              <SortHeader label={tr('Αντικείμενο')} sortKey="name" sort={order.sort} onSort={order.toggle} />
            </span>
            <span>
              {/* Under a department's heading the column says the specialty (the department is the heading). */}
              {byDepartment ? (
                <SortHeader label={tr('Ειδικότητα')} sortKey="specialty" sort={order.sort} onSort={order.toggle} />
              ) : (
                <SortHeader label={tr('Τμήμα')} sortKey="department" sort={order.sort} onSort={order.toggle} />
              )}
            </span>
            <span>
              <SortHeader label={tr('Ειδικότητα')} sortKey="specialty" sort={order.sort} onSort={order.toggle} />
            </span>
            <span>
              <SortHeader
                label={queue === 'INCOMING' ? tr('Σύνθεση / κατάσταση') : tr('Κατάσταση')}
                sortKey="state"
                sort={order.sort}
                onSort={order.toggle}
              />
            </span>
            <span>{tr('Στάδιο')}</span>
            <span>{tr('Ενέργειες')}</span>
          </div>
          <div className="ster-list-scroll">
            {listed.map(item => {
              if ('load' in item) {
                const load = item.load;
                // One block per load: its sterilizer and cycle, what it holds, and its own release.
                return (
                  <div className="ster-load-group" key={`load-${load.id}`}>
                    <span>
                      <b>{trData(load.equipment)}</b> · {tr('κύκλος {0}', shortCycleNumber(load.cycleNumber))}{' '}
                      <small>{contentOf(load.items.map(item => item.assetKind))}</small>
                    </span>
                    <button
                      className="primary compact"
                      data-tour="load-release"
                      onClick={() => openLoadRelease(load.id)}
                    >
                      <ShieldCheck size={15} /> {tr('Αποδέσμευση')}
                    </button>
                  </div>
                );
              }
              if ('washLoad' in item) {
                const load = item.washLoad;
                // A load in the washer: its washer and cycle, since when, and the end of its wash.
                return (
                  <div className="ster-load-group in-washer" key={`wash-${load.id}`}>
                    <span>
                      <b>{trData(load.equipment)}</b> · {tr('κύκλος {0}', shortCycleNumber(load.cycleNumber))}
                      <em className="ster-washer-since">
                        <Hourglass size={13} aria-hidden="true" />
                        {tr('Στο πλυντήριο από {0}', load.createdAt.split(' ')[1] || load.createdAt)}
                      </em>
                      <small>{contentOf(item.items.map(x => x.kind))}</small>
                    </span>
                    <button className="primary compact" onClick={() => openWashFinish(load.id)}>
                      <CheckCircle2 size={15} /> {tr('Ολοκλήρωση πλύσης')}
                    </button>
                  </div>
                );
              }
              if ('waiting' in item)
                return (
                  <div className="ster-load-group" key="wash-waiting">
                    <span>
                      <b>{tr('Αναμένουν πλύση')}</b>
                      <small>{contentOf(item.waiting.map(x => x.kind))}</small>
                    </span>
                  </div>
                );
              if ('department' in item)
                return (
                  <div className="ster-load-group" key={`department-${item.department}`}>
                    <span>
                      <b>{trData(item.department) || tr('Χωρίς τμήμα')}</b>
                      <small>{contentOf(item.items.map(x => x.kind))}</small>
                    </span>
                    {/* One button hierarchy in every stage: the row's own action is the filled «primary compact», a
                        group's «… όλων» is the outline «app-button-secondary ster-group-action». */}
                    {queue === 'INCOMING' ? (
                      <button
                        className="app-button app-button-secondary ster-group-action"
                        onClick={() => openReceiptBatch(item.items)}
                      >
                        <ScanBarcode size={15} /> {tr('Παραλαβή όλων')}
                      </button>
                    ) : (
                      <button
                        className="app-button app-button-secondary ster-group-action"
                        onClick={() => openDeliveryBatch(item.department)}
                      >
                        <UserRoundCheck size={15} /> {tr('Παράδοση όλων')}
                      </button>
                    )}
                  </div>
                );
              const x = item.x;
              const washLoad = washLoadOf.get(keyOf(x));
              const assetIssues = openIssuesOf(x.barcode);
              const detail = x.kind === 'SET' ? `/sets/${x.id}` : `/tools/${x.id}`;
              const again = showsReprocess
                ? reprocessReason(x.id, sterilizationCycles, sterilizationReleases, processLoads, recallCases)
                : undefined;
              return (
                <div className={`ster-work-row${washLoad ? ' in-washer' : ''}`} key={`${x.kind}-${x.id}`}>
                  <div className={`ster-asset-cell${picking ? ' with-pick' : ''}`}>
                    {picking && washLoad && <span className="ster-row-pick-spacer" aria-hidden="true" />}
                    {picking && !washLoad && (
                      <input
                        type="checkbox"
                        className="ster-row-pick"
                        checked={!left.has(keyOf(x))}
                        onChange={() => toggleLeft(keyOf(x))}
                        aria-label={tr('Στη φόρτωση: {0}', x.barcode)}
                      />
                    )}
                    <AssetTypeIcon
                      kind={x.kind}
                      maxUses={x.kind === 'TOOL' ? x.maxUses : undefined}
                      wearCheck={x.kind === 'TOOL' ? x.wearCheck : undefined}
                      framed
                      className="ster-kind"
                      size={18}
                    />
                    <div className="ster-asset">
                      <div>
                        <Link to={detail} className="mono ster-code">
                          {x.barcode}
                        </Link>
                      </div>
                      <Link to={detail} className="ster-asset-name">
                        {displayAssetName(x.name)}
                      </Link>
                    </div>
                  </div>
                  <div className="ster-cell-text ster-cell-department">
                    {byDepartment ? (
                      <span>{trData(x.specialty) || '—'}</span>
                    ) : (
                      <>
                        <strong>{trData(x.department) || tr('Χωρίς τμήμα')}</strong>
                        <span className="ster-tablet-specialty">{trData(x.specialty) || '—'}</span>
                      </>
                    )}
                  </div>
                  <div className="ster-cell-text ster-cell-specialty">
                    <span>{trData(x.specialty) || '—'}</span>
                  </div>
                  <div className="ster-meta">
                    {queue === 'INCOMING' ? (
                      // A Set's composition (the column says so); a standalone instrument has none.
                      x.kind === 'SET' ? (
                        <strong className={x.actual !== x.expected ? 'warn-text' : ''}>
                          {x.actual} / {x.expected}
                        </strong>
                      ) : null
                    ) : assetIssues.length === 0 && !again ? (
                      // The stage is the tab itself: the column only speaks up for something to see.
                      <span className="ster-meta-none">—</span>
                    ) : null}
                    {again && (
                      <span
                        className="ster-reprocess"
                        title={[reprocessText(again), again.note].filter(Boolean).join(' · ')}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        {again.kind === 'CYCLE_FAILED'
                          ? tr('Ξανά: αποτυχία κύκλου')
                          : again.kind === 'RECALLED'
                            ? tr('Ξανά: ανάκληση φορτίου')
                            : tr('Ξανά: δεν αποδεσμεύτηκε')}
                        <small>
                          {trData(again.sterilizer)} · {again.cycleNumber}
                        </small>
                      </span>
                    )}
                    {assetIssues.length > 0 && (
                      // What is open, not only how many: the type of the newest, its note on hover.
                      <span
                        className="issue-inline"
                        title={assetIssues.map(i => [trData(i.type), i.note].filter(Boolean).join(': ')).join('\n')}
                      >
                        <TriangleAlert size={14} />
                        {trData(assetIssues[0].type)}
                        {assetIssues.length > 1 && ` +${assetIssues.length - 1}`}
                      </span>
                    )}
                    {(() => {
                      // The department's note with the dispatch, at every stage until it goes back.
                      const note = dispatches.get(x.barcode)?.note;
                      return note ? (
                        <span className="ster-dispatch-note" title={note}>
                          {note}
                        </span>
                      ) : null;
                    })()}
                    {queue === 'INCOMING' &&
                      (() => {
                        // A physical handover (signed) still to come, or a department that only sends electronically.
                        if (!signatureExempt(x.department, receiptPolicy, 'RECEIPT'))
                          return <span className="ster-handover pending">{tr('Εκκρεμεί φυσική παράδοση')}</span>;
                        const sent = dispatches.get(x.barcode);
                        return (
                          <span className="ster-handover electronic" title={sent?.at}>
                            {sent ? tr('Ηλεκτρονικά · {0}', trData(sent.by)) : tr('Ηλεκτρονική αποστολή')}
                          </span>
                        );
                      })()}
                    {queue === 'INCOMING' &&
                      (() => {
                        // The operating theatre's count at sending: a shortage shows here before the receipt.
                        const last = counts.find(c => c.setId === x.id);
                        return last?.missing?.length ? (
                          <span className="ster-count-shortage" title={tr('Λείπουν: {0}', last.missing.join(', '))}>
                            {tr('Καταμέτρηση: λείπουν {0}', last.missing.length)}
                          </span>
                        ) : null;
                      })()}
                  </div>
                  <div className="ster-status">
                    <small>{queueStageLabel}</small>
                  </div>
                  <div className="ster-row-action">
                    {queue === 'INCOMING' ? (
                      <button className="primary compact" onClick={() => openReceipt(x.kind, x)}>
                        <CheckCircle2 size={15} /> {trc('action', 'Παραλαβή')}
                      </button>
                    ) : queue === 'WASHING' ? (
                      // Loaded from the header button with the ticked items; washing without a washer only where
                      // Studio allows it, one item at a time. In the washer: there until «Ολοκλήρωση πλύσης».
                      washLoad ? (
                        <span className="ster-load-badge washer">
                          <Hourglass size={13} /> {tr('Στο πλυντήριο')}
                        </span>
                      ) : washWithoutWasher ? (
                        <button className="ster-row-alt" onClick={() => openCheckpoint(x.kind, x, 'WASHING')}>
                          {tr('Χωρίς πλυντήριο')}
                        </button>
                      ) : pickedKeys.includes(keyOf(x)) ? (
                        <span className="ster-load-badge in">
                          <CheckCircle2 size={13} /> {tr('Στο φορτίο')}
                        </span>
                      ) : (
                        <span className="ster-load-badge">{tr('Εκτός φορτίου')}</span>
                      )
                    ) : queue === 'PREP' ? (
                      <button
                        className="primary compact ster-primary-action"
                        onClick={() => openPreparation(x.kind, x)}
                      >
                        <Layers3 size={15} /> {tr('Έλεγχος & Σύνθεση') + ' '}
                        <ArrowRight size={14} />
                      </button>
                    ) : queue === 'PACKAGING' ? (
                      <button className="primary compact" onClick={() => openCheckpoint(x.kind, x, 'PACKAGING')}>
                        <Box size={15} /> {tr('Έλεγχος συσκευασίας')}
                      </button>
                    ) : queue === 'PROCESS' ? (
                      pickedKeys.includes(keyOf(x)) ? (
                        <span className="ster-load-badge in">
                          <CheckCircle2 size={13} /> {tr('Στο φορτίο')}
                        </span>
                      ) : (
                        <span className="ster-load-badge">{tr('Εκτός φορτίου')}</span>
                      )
                    ) : queue === 'RELEASE' ? (
                      // In a load: released with it, from the load's block above.
                      inLoad.has(keyOf(x)) ? null : (
                        <button className="primary compact" onClick={() => openRelease(x.kind, x)}>
                          <ShieldCheck size={15} /> {tr('Έλεγχος αποδέσμευσης')}
                        </button>
                      )
                    ) : queue === 'STORAGE' ? (
                      <button className="primary compact" onClick={() => openCheckpoint(x.kind, x, 'STORAGE')}>
                        <PackageCheck size={15} /> {tr('Έλεγχος αποθήκευσης')}
                      </button>
                    ) : (
                      <button className="primary compact" onClick={() => openDelivery(x.kind, x)}>
                        <UserRoundCheck size={15} /> {tr('Παράδοση')}
                      </button>
                    )}
                    {/* Owner, hospital admin and supervisor: put it back to an earlier stage after a mistake. */}
                    {stageReturnInfo(x.kind, x.id) && (
                      <button
                        className="ster-row-return"
                        title={tr('Επιστροφή σε στάδιο ή στο τμήμα')}
                        aria-label={tr('Επιστροφή σε στάδιο ή στο τμήμα')}
                        onClick={() => setReturning({kind: x.kind, id: x.id, barcode: x.barcode, name: x.name})}
                      >
                        <Undo2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      {returning && <StageReturnModal asset={returning} onClose={() => setReturning(undefined)} />}
    </div>
  );
}
