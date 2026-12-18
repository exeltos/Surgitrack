import {displayAssetName} from '../../core/demoNames';
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  Ban,
  History,
  Layers3,
  PackageCheck,
  Plus,
  TriangleAlert,
} from 'lucide-react';
import {expiryAlerts, expiryCountText, formatExpiry, sterileExpiryList} from '../../core/sterileExpiry';
import PageHeader from '../../components/ui/PageHeader';
import {useSurgi} from '../../store/SurgiStore';
import {workflowStageState} from '../../core/workflow';
import {useLibraries} from '../../core/LibraryStore';
import {useAppPreferences} from '../../core/AppPreferences';
import {demoDepartments} from '../../config/demoRoles';
import {ACCESS_REQUESTS_CHANGED, countPendingAccessRequests, managedHospitalId} from '../../data/cloud/accessRequests';
import type {AssetState} from '../../types/domain';
import {trData} from '../../i18n';
import {presetPath} from '../../core/listMemory';
import {belowMinimum, minimumRows} from '../../core/stockMinimums';
import {useHasModule} from '../../data/cloud/modulesContext';
import {movementStamp} from '../../core/movementTime';
import {movementText} from '../../core/movementText';
import {equipmentChanges, type EquipmentChange} from '../../core/equipmentChanges';
import PromoCards from '../../components/layout/PromoCards';
import TodayBand from '../../components/layout/TodayBand';
import AssetSheetDialog from '../reports/AssetSheetDialog';

/** Where an item is in the sterilization cycle, in process order. */
const PROCESS_STATES: AssetState[] = [
  'PENDING_STERILIZATION',
  'IN_WASHING',
  'IN_PREPARATION',
  'IN_PACKAGING',
  'IN_STERILIZATION',
  'AWAITING_RELEASE',
  'IN_STORAGE',
];

/** The Sterilization workspace tab that shows items in each state. */
const QUEUE_OF: Partial<Record<AssetState, string>> = {
  PENDING_STERILIZATION: 'INCOMING',
  IN_WASHING: 'WASHING',
  IN_PREPARATION: 'PREP',
  IN_PACKAGING: 'PACKAGING',
  IN_STERILIZATION: 'PROCESS',
  AWAITING_RELEASE: 'RELEASE',
  IN_STORAGE: 'STORAGE',
  READY_FOR_PICKUP: 'READY',
};

/**
 * The hospital admin's home: the whole hospital at a glance — where the sets and instruments
 * are, what each department holds, what is stuck, and the latest movements.
 */
const DEPARTMENTS_SHOWN = 5;

/** A movement's text without the load's inner id (L1794482016773-t8wvpx): it tells a person nothing. */
const plainStatus = (text: string) =>
  text
    .replace(/ L\d{9,}-[a-z0-9]+/g, '')
    .replace(/^(Φορτίο|Load) · /, '')
    .trim();

export default function HospitalOverviewPage() {
  const {sets, tools, retiredTools, issues, movements, lifecycleAlerts, purchaseOrders, processLoads, can} = useSurgi();
  // An issue or a movement names its Set or instrument as «barcode · name»: its row opens that card.
  const assetPath = (label: string) => {
    const barcode = label.split(' · ')[0].trim().toUpperCase();
    const known = (item: {barcode: string; legacyBarcodes?: string[]}) =>
      item.barcode.toUpperCase() === barcode || !!item.legacyBarcodes?.some(code => code.toUpperCase() === barcode);
    const set = sets.find(known);
    if (set) return `/sets/${set.id}`;
    // A retired instrument has no card to open: its row keeps the list it came from.
    const tool = tools.find(known);
    return tool ? `/tools/${tool.id}` : undefined;
  };
  /** A dd/mm/yyyy… date as the history's date filters take it (yyyy-mm-dd). */
  const dayOf = (at: string) => {
    const match = at.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : '';
  };
  /** The history with these filters: in Traceability for who has it (its «Όλες οι κινήσεις» tab), else on its own. */
  const historyPath = (filters: Record<string, string>) =>
    can('traceability.view')
      ? `/traceability?${new URLSearchParams({tab: 'history', preset: '1', ...filters}).toString()}`
      : presetPath('/movements', filters);
  /**
   * Where an activity row opens: a Set's or an instrument's card; a retired instrument's sheet (it has no card); an
   * instrument no longer kept (deleted) in the history, showing its own movements only.
   */
  const targetOf = (label: string): {to: string} | {sheet: string} => {
    const to = assetPath(label);
    if (to) return {to};
    const barcode = label.split(' · ')[0].trim().toUpperCase();
    if (retiredTools.some(t => t.barcode.toUpperCase() === barcode)) return {sheet: barcode};
    return {to: historyPath({q: barcode})};
  };
  /** Several made together («3 εργαλεία»): the history of that day, showing those changes. */
  const groupTarget = (c: EquipmentChange) => {
    const day = dayOf(c.moves[0].at);
    return historyPath({q: c.head, dateFrom: day, dateTo: day, kind: c.moves[0].assetKind});
  };
  const [sheet, setSheet] = useState<string | null>(null);
  const rowLink = (target: {to: string} | {sheet: string}, children: ReactNode, title?: string) =>
    'to' in target ? (
      <Link to={target.to} title={title}>
        {children}
      </Link>
    ) : (
      <button type="button" className="dash-row-button" title={title} onClick={() => setSheet(target.sheet)}>
        {children}
      </button>
    );
  const {departments, systemSettings, sterilizationWorkflow} = useLibraries();
  const {lang} = useAppPreferences();
  const L = (el: string, en: string) => (lang === 'el' ? el : en);
  const hospitalId = managedHospitalId();
  const [pendingAccess, setPendingAccess] = useState(0);
  // The busiest departments first; the rest behind «+N ακόμη», so the card shows whole rows.
  const [allDepartments, setAllDepartments] = useState(false);

  useEffect(() => {
    if (!hospitalId) return;
    const refresh = () => void countPendingAccessRequests(hospitalId).then(setPendingAccess);
    refresh();
    window.addEventListener(ACCESS_REQUESTS_CHANGED, refresh);
    return () => window.removeEventListener(ACCESS_REQUESTS_CHANGED, refresh);
  }, [hospitalId]);

  // Sets and standalone instruments move through the cycle; set members travel with their set.
  const tracked = useMemo(() => [...sets, ...tools.filter(t => t.mode === 'STANDALONE')], [sets, tools]);
  const inProcess = tracked.filter(a => PROCESS_STATES.includes(a.state));
  const ready = tracked.filter(a => a.state === 'READY_FOR_PICKUP');
  const openIssues = issues.filter(i => i.status === 'OPEN');
  // Kinds below their minimum stock (a module the platform owner gives a hospital).
  const withMinimums = useHasModule('STOCK_MINIMUMS');
  const lowStock = useMemo(
    () =>
      withMinimums
        ? belowMinimum(minimumRows([...tools, ...retiredTools], purchaseOrders, systemSettings.stockMinimums))
        : [],
    [withMinimums, tools, retiredTools, purchaseOrders, systemSettings.stockMinimums],
  );
  const lost = tracked.filter(a => a.state === 'LOST' || a.state === 'SERVICE');

  const byDepartment = useMemo(
    () =>
      demoDepartments(departments)
        .map(d => {
          const mine = tracked.filter(a => a.department === d.el);
          return {
            id: d.id,
            key: d.el,
            name: lang === 'el' ? d.el : d.en,
            total: mine.length,
            atDepartment: mine.filter(a => a.state === 'IN_DEPARTMENT').length,
            inProcess: mine.filter(a => PROCESS_STATES.includes(a.state)).length,
            ready: mine.filter(a => a.state === 'READY_FOR_PICKUP').length,
            issues: openIssues.filter(i => i.department === d.el).length,
          };
        })
        // A department with no equipment (supplies, biomedical) only takes a row.
        .filter(d => d.total > 0)
        .sort((a, b) => b.total - a.total),
    [departments, tracked, openIssues, lang],
  );
  // Movement times are Greek-locale strings ("14/08/2026 09:28" or "14/8/26, 9:28 π.μ."); newest
  // first, keeping the stored order for anything unparseable.
  const latestMovements = useMemo(
    () =>
      movements
        .map((m, index) => ({m, index, stamp: movementStamp(m.at)}))
        .sort((a, b) => b.stamp - a.stamp || a.index - b.index),
    [movements],
  );
  // Only the stages this hospital runs (Studio › Sterilization flow); the sterilizer stage shows what waits
  // to be loaded and what is in the sterilizer now.
  const inSterilizer = new Set(
    processLoads
      .filter(load => load.kind === 'STERILIZATION' && load.status === 'OPEN')
      .flatMap(load => load.items.map(item => item.assetId)),
  );
  // Every stage the hospital uses, up to the delivery (ready for pickup), in the order of the flow.
  const pipeline = sterilizationWorkflow.stages.flatMap(
    (stage): Array<{key: string; label: string; queue?: string; count: number}> => {
      const state = workflowStageState[stage.id] as AssetState;
      const here = tracked.filter(a => a.state === state);
      if (!stage.enabled && !here.length) return [];
      if (stage.id === 'DELIVERY')
        return [{key: stage.id, label: L('Παράδοση', 'Delivery'), queue: QUEUE_OF[state], count: here.length}];
      if (stage.id !== 'STERILIZATION')
        return [{key: stage.id, label: L(stage.labelEl, stage.labelEn), queue: QUEUE_OF[state], count: here.length}];
      const running = here.filter(a => inSterilizer.has(a.id)).length;
      return [
        {
          key: 'PROCESS',
          label: L(stage.labelEl, stage.labelEn),
          queue: 'PROCESS',
          count: here.length - running,
        },
        {key: 'IN_STERILIZER', label: L('Στον κλίβανο', 'In the sterilizer'), queue: 'IN_STERILIZER', count: running},
      ];
    },
  );
  const pipelineMax = Math.max(1, ...pipeline.map(p => p.count));

  const shortSets = sets.filter(x => x.actual < x.expected).length;
  const sterile = sterileExpiryList(sets, tools);
  const expiry = expiryAlerts(sterile);
  const expired = expiry.filter(e => e.state === 'EXPIRED').length;
  // What waits for action, most urgent first (the red ones, then the amber): one row per kind, with the count and a
  // few examples, opening the list that holds them.
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const triage: Array<{key: string; tone: 'bad' | 'warn'; count: number; title: string; note?: string; to: string}> =
    [];
  if (expiry.length > 0)
    triage.push({
      key: 'expiry',
      tone: expired ? 'bad' : 'warn',
      count: expiry.length,
      title: expiryCountText(expired, expiry.length - expired),
      note: expiry
        .slice(0, 2)
        .map(e => `${e.barcode} (${formatExpiry(e.sterileUntil).slice(0, 5)})`)
        .join(' · '),
      to: '/expiry',
    });
  if (openIssues.length > 0)
    triage.push({
      key: 'issues',
      tone: 'bad',
      count: openIssues.length,
      title: L(
        `${openIssues.length} ${plural(openIssues.length, 'ανοιχτή εκκρεμότητα', 'ανοιχτές εκκρεμότητες')}`,
        `${openIssues.length} open ${plural(openIssues.length, 'issue', 'issues')}`,
      ),
      note: openIssues
        .slice(0, 2)
        .map(i => `${i.asset.split(' · ')[0]} · ${trData(i.type)}`)
        .join(' · '),
      to: presetPath('/issues', {status: 'OPEN'}),
    });
  if (shortSets > 0)
    triage.push({
      key: 'short',
      tone: 'warn',
      count: shortSets,
      title: L(`${shortSets} Σετ με έλλειψη`, `${shortSets} ${plural(shortSets, 'Set', 'Sets')} incomplete`),
      note: sets
        .filter(x => x.actual < x.expected)
        .slice(0, 3)
        .map(x => x.barcode)
        .join(' · '),
      to: presetPath('/sets', {completeness: 'SHORT'}),
    });
  if (lowStock.length > 0)
    triage.push({
      key: 'stock',
      tone: 'warn',
      count: lowStock.length,
      title: L(
        `${lowStock.length} είδη κάτω από το ελάχιστο απόθεμα`,
        `${lowStock.length} kinds below their minimum stock`,
      ),
      note: lowStock
        .slice(0, 3)
        .map(r => displayAssetName(r.name))
        .join(' · '),
      to: '/stock?view=minimums',
    });
  // Usage alerts hold Sets and instruments, with a few uses left or none: each kind opens the list that holds exactly
  // those (an instrument with none left is not in «few left», and a Set is not in the instrument list).
  const usageRows = [
    {kind: 'TOOL', none: true, to: presetPath('/tools', {usage: 'EXHAUSTED'})},
    {kind: 'SET', none: true, to: presetPath('/sets', {usage: 'EXHAUSTED'})},
    {kind: 'TOOL', none: false, to: presetPath('/tools', {usage: 'LOW'})},
    {kind: 'SET', none: false, to: presetPath('/sets', {usage: 'LOW'})},
  ] as const;
  for (const row of usageRows) {
    const group = lifecycleAlerts.filter(a => a.assetKind === row.kind && (a.remaining === 0) === row.none);
    if (group.length === 0) continue;
    const tool = row.kind === 'TOOL';
    triage.push({
      key: `limit-${row.kind}-${row.none}`,
      tone: row.none ? 'bad' : 'warn',
      count: group.length,
      title: row.none
        ? L(
            `${group.length} ${tool ? plural(group.length, 'εργαλείο', 'εργαλεία') : plural(group.length, 'Σετ', 'Σετ')} με εξαντλημένες χρήσεις`,
            `${group.length} ${tool ? plural(group.length, 'instrument', 'instruments') : plural(group.length, 'Set', 'Sets')} out of uses`,
          )
        : L(
            `${group.length} ${tool ? plural(group.length, 'εργαλείο', 'εργαλεία') : 'Σετ'} κοντά στο όριο χρήσεων`,
            `${group.length} ${tool ? plural(group.length, 'instrument', 'instruments') : plural(group.length, 'Set', 'Sets')} near the usage limit`,
          ),
      note: group
        .slice(0, 2)
        .map(a => (row.none ? a.barcode : `${a.barcode} · ${L(`απομένουν ${a.remaining}`, `${a.remaining} left`)}`))
        .join(' · '),
      to: row.to,
    });
  }
  triage.sort((a, b) => Number(b.tone === 'bad') - Number(a.tone === 'bad'));
  // People waiting to be let in come first: nobody else can do it for them.
  if (pendingAccess > 0)
    triage.unshift({
      key: 'access',
      tone: 'warn',
      count: pendingAccess,
      title: L(
        `${pendingAccess} ${pendingAccess === 1 ? 'αίτημα πρόσβασης περιμένει' : 'αιτήματα πρόσβασης περιμένουν'} έγκριση`,
        `${pendingAccess} access ${pendingAccess === 1 ? 'request is' : 'requests are'} awaiting approval`,
      ),
      note: L('Οργάνωση', 'Organization'),
      to: '/hospital',
    });

  // Where every unit of equipment is: Sets and standalone instruments by state, plus the instruments in Stock.
  const stockTools = tools.filter(t => t.mode === 'STOCK');
  const location = [
    {
      key: 'dept',
      label: L('Στα τμήματα', 'In departments'),
      n: tracked.filter(a => a.state === 'IN_DEPARTMENT').length,
    },
    {key: 'process', label: L('Στην Αποστείρωση', 'In sterilization'), n: inProcess.length},
    {key: 'ready', label: L('Έτοιμα για παραλαβή', 'Ready for pickup'), n: ready.length},
    {key: 'stock', label: L('Σε Απόθεμα', 'In stock'), n: stockTools.length},
    {key: 'lost', label: L('Service / απολεσθέντα', 'Service / lost'), n: lost.length},
  ];
  const locationTotal = location.reduce((sum, x) => sum + x.n, 0);
  // Movements per day over the last 14 days.
  const perDay = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({length: 14}, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (13 - i));
      return {day: d, n: 0};
    });
    for (const m of movements) {
      const stamp = movementStamp(m.at);
      if (!stamp) continue;
      const d = new Date(stamp);
      d.setHours(0, 0, 0, 0);
      const slot = days.find(x => x.day.getTime() === d.getTime());
      if (slot) slot.n++;
    }
    return days;
  }, [movements]);
  const perDayMax = Math.max(1, ...perDay.map(x => x.n));
  // The changes to the equipment in the same 14 days (new, moved between Sets, out of use): shown first, apart from the
  // daily round.
  const changes = useMemo(() => equipmentChanges(movements, perDay[0].day.getTime()), [movements, perDay]);
  const [activityView, setActivityView] = useState<'changes' | 'all'>('changes');
  // «Σήμερα», «7 ημέρες», «14 ημέρες» filter the list below in place (a row opens the item); it opens on today.
  const [activityDays, setActivityDays] = useState<1 | 7 | 14>(1);
  const sinceDays = (days: number) => perDay[perDay.length - days].day.getTime();
  const changesIn = (days: number) => changes.filter(c => c.stamp >= sinceDays(days));
  const shownChanges = changesIn(activityDays);
  const shownMovements = latestMovements.filter(x => x.stamp >= sinceDays(activityDays)).map(x => x.m);
  const changeLabel = (c: EquipmentChange) => {
    const first = c.moves[0];
    if (c.kind === 'NEW') {
      if (/^Δημιουργία (Set|Σετ|από )/.test(c.head)) return L('Νέο Σετ', 'New Set');
      if (c.head.startsWith('Επαναφορά')) return L('Επαναφορά από τον Κάδο', 'Restored from the bin');
      if (c.head.startsWith('Αρχική καταχώριση')) return L('Καταχώριση από Excel', 'Entered from Excel');
      if (c.head.startsWith('Παραλαβή παραγγελίας'))
        return L('Νέο εργαλείο από παραγγελία', 'New instrument from an order');
      return L('Νέο εργαλείο', 'New instrument');
    }
    if (c.kind === 'OUT' && c.head.startsWith('Συμπλήρωση'))
      return L('Εκτός χρήσης · όριο χρήσεων', 'Out of use · use limit');
    return plainStatus(movementText(c.kind === 'OUT' ? first.status : c.head));
  };
  const changeTitle = (c: EquipmentChange) =>
    c.moves.length === 1
      ? displayAssetName(c.moves[0].asset)
      : c.moves[0].assetKind === 'SET'
        ? L(`${c.moves.length} Σετ`, `${c.moves.length} Sets`)
        : L(`${c.moves.length} εργαλεία`, `${c.moves.length} instruments`);
  const CHANGE_ICON = {NEW: Plus, MOVE: ArrowLeftRight, OUT: Ban};
  const deptMax = Math.max(1, ...byDepartment.map(d => d.total));
  // Today's work in Sterilization, for «Σήμερα»: the cycles started and the loads released (the cards below show what
  // is where now and what waits).
  const todayKey = new Date().toDateString();
  // A load rejected at release keeps its release time too (it goes to reprocessing): only the released ones count.
  const today = (kind: 'STERILIZATION' | 'WASHING', field: 'createdAt' | 'releasedAt') =>
    processLoads.filter(load => {
      if (field === 'releasedAt' && load.status !== 'RELEASED' && load.status !== 'RECALLED') return false;
      const at = load.kind === kind ? load[field] : undefined;
      const stamp = at ? movementStamp(at) : 0;
      return !!stamp && new Date(stamp).toDateString() === todayKey;
    }).length;
  const dayLabel = (d: Date) =>
    d.toLocaleDateString(lang === 'el' ? 'el-GR' : 'en-GB', {day: 'numeric', month: 'short'});

  return (
    <div className="hospital-overview dash">
      <PageHeader eyebrow={L('Πίνακας ελέγχου', 'Dashboard')} title={L('Επισκόπηση', 'Overview')} />

      <TodayBand
        counts={[
          {
            n: today('STERILIZATION', 'createdAt'),
            label: L('Κύκλοι αποστείρωσης', 'Sterilization cycles'),
            to: '/sterilizers',
          },
          {n: today('WASHING', 'createdAt'), label: L('Κύκλοι πλύσης', 'Washing cycles'), to: '/sterilizers'},
          {
            n: today('STERILIZATION', 'releasedAt'),
            label: L('Φορτία αποδεσμεύτηκαν', 'Loads released'),
            to: '/sterilizers',
          },
        ]}
        next={null}
        events={processLoads.filter(load => load.kind === 'STERILIZATION').map(load => load.createdAt)}
        eventsLabel={n => L(`${n} κύκλοι αποστείρωσης`, `${n} sterilization cycles`)}
        expiries={sterile}
      />

      <PromoCards />

      <div className="dash-grid">
        <section className="dash-card dash-attention">
          <header>
            <div>
              <b>{L('Χρειάζεται προσοχή', 'Needs attention')}</b>
              <small>
                {L('Ό,τι περιμένει δράση, με σειρά σημασίας.', 'What is waiting for action, most urgent first.')}
              </small>
            </div>
          </header>
          <ul className="dash-list dash-triage" tabIndex={0} aria-label={L('Χρειάζεται προσοχή', 'Needs attention')}>
            {triage.map(item => (
              <li key={item.key} className={item.tone}>
                <Link to={item.to}>
                  <i aria-hidden="true" />
                  <span>
                    <b>{item.title}</b>
                    {item.note && <small>{item.note}</small>}
                  </span>
                  <em>{item.count}</em>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </li>
            ))}
            {triage.length === 0 && (
              <li className="ok">
                <PackageCheck size={15} />
                <span>{L('Όλα εντάξει: τίποτα δεν περιμένει.', 'All clear: nothing is waiting.')}</span>
              </li>
            )}
          </ul>
        </section>

        <section className="dash-card dash-flow">
          <header>
            <div>
              <b>{L('Ροή Αποστείρωσης', 'Sterilization flow')}</b>
              <small>{L('Πόσα βρίσκονται σε κάθε στάδιο τώρα.', 'How many are at each stage right now.')}</small>
            </div>
            <Activity size={18} />
          </header>
          <div className="dash-bars" tabIndex={0} aria-label={L('Ροή Αποστείρωσης', 'Sterilization flow')}>
            {pipeline.map(p => (
              <Link
                key={p.key}
                className="dash-bar"
                to={`/sterilization?queue=${p.queue}`}
                title={`${p.label}: ${p.count}`}
              >
                {/* The short form fits the card; the full name is in the tooltip. */}
                <span className="dash-bar-name">{p.label}</span>
                <span className="dash-bar-track">
                  {p.count > 0 && <i style={{width: `${(p.count / pipelineMax) * 100}%`}} />}
                </span>
                <strong>{p.count}</strong>
              </Link>
            ))}
          </div>
        </section>

        <section className="dash-card dash-equipment">
          <header>
            <div>
              <b>{L('Εξοπλισμός', 'Equipment')}</b>
              <small>
                {L(
                  `${sets.length} Σετ · ${tools.length} εργαλεία (${stockTools.length} στο Απόθεμα)`,
                  `${sets.length} Sets · ${tools.length} instruments (${stockTools.length} in Stock)`,
                )}
              </small>
            </div>
            <Layers3 size={18} />
          </header>
          <div className="dash-stack" role="img" aria-label={location.map(x => `${x.label}: ${x.n}`).join(', ')}>
            {locationTotal === 0 ? (
              <i className="empty" />
            ) : (
              location
                .filter(x => x.n > 0)
                .map(x => (
                  <i key={x.key} className={`seg-${x.key}`} style={{flexGrow: x.n}} title={`${x.label}: ${x.n}`} />
                ))
            )}
          </div>
          {/* The legend of the bar is also the legend of the departments below: the same colours. */}
          <ul className="dash-legend-row" aria-label={L('Πού βρίσκεται ο εξοπλισμός', 'Where the equipment is')}>
            {location.map(x => (
              <li key={x.key}>
                <span className={`dot seg-${x.key}`} />
                {x.label} <strong>{x.n}</strong>
              </li>
            ))}
          </ul>
          <div className="dash-depts-list" tabIndex={0} aria-label={L('Ανά τμήμα', 'By department')}>
            {(allDepartments ? byDepartment : byDepartment.slice(0, DEPARTMENTS_SHOWN)).map(d => {
              const other = Math.max(0, d.total - d.atDepartment - d.inProcess - d.ready);
              return (
                // The row opens the department; its issues mark opens its open issues.
                <div key={d.id} className="dash-dept">
                  <Link
                    className="dash-dept-main"
                    to={`/overview/department?d=${encodeURIComponent(d.key)}`}
                    title={`${d.name}: ${d.total}`}
                  >
                    <span className="dash-dept-name">{d.name}</span>
                    <span className="dash-dept-track">
                      <span className="dash-dept-fill" style={{width: `${(d.total / deptMax) * 100}%`}}>
                        <i className="seg-dept" style={{flexGrow: d.atDepartment}} />
                        <i className="seg-process" style={{flexGrow: d.inProcess}} />
                        <i className="seg-ready" style={{flexGrow: d.ready}} />
                        <i className="seg-lost" style={{flexGrow: other}} />
                      </span>
                    </span>
                    <strong>{d.total}</strong>
                  </Link>
                  {d.issues ? (
                    <Link
                      className="dash-pill bad"
                      to={presetPath('/issues', {status: 'OPEN', department: d.key})}
                      title={L('Ανοιχτές εκκρεμότητες του τμήματος', "The department's open issues")}
                      aria-label={L(
                        `${d.issues} ανοιχτές εκκρεμότητες: ${d.name}`,
                        `${d.issues} open issues: ${d.name}`,
                      )}
                    >
                      <TriangleAlert size={12} aria-hidden="true" /> {d.issues}
                    </Link>
                  ) : (
                    <span className="dash-pill" />
                  )}
                </div>
              );
            })}
            {byDepartment.length > DEPARTMENTS_SHOWN && (
              <button type="button" className="dash-more" onClick={() => setAllDepartments(v => !v)}>
                {allDepartments
                  ? L('Λιγότερα', 'Fewer')
                  : L(
                      `+${byDepartment.length - DEPARTMENTS_SHOWN} ακόμη`,
                      `+${byDepartment.length - DEPARTMENTS_SHOWN} more`,
                    )}
              </button>
            )}
            {byDepartment.length === 0 && (
              <p className="hospital-empty">{L('Δεν υπάρχουν τμήματα ακόμα.', 'No departments yet.')}</p>
            )}
          </div>
        </section>

        <section className="dash-card dash-activity">
          <header>
            <div>
              <b>{L('Δραστηριότητα', 'Activity')}</b>
              <small>
                {activityDays === 1
                  ? L('Κινήσεις σήμερα.', 'Movements today.')
                  : L(`Κινήσεις των τελευταίων ${activityDays} ημερών.`, `Movements of the last ${activityDays} days.`)}
              </small>
            </div>
            <Link to="/movements">{L('Όλο το ιστορικό', 'Full history')}</Link>
          </header>
          <div className="dash-activity-stats">
            {(
              [
                [1, L('Σήμερα', 'Today')],
                [7, L('7 ημέρες', '7 days')],
                [14, L('14 ημέρες', '14 days')],
              ] as const
            ).map(([days, label]) => (
              <button
                key={days}
                type="button"
                aria-pressed={activityDays === days}
                className={activityDays === days ? 'active' : undefined}
                onClick={() => setActivityDays(days)}
              >
                <b>
                  {activityView === 'changes'
                    ? changesIn(days).length
                    : perDay.slice(-days).reduce((sum, x) => sum + x.n, 0)}
                </b>
                <small>{label}</small>
              </button>
            ))}
          </div>
          <div className="dash-switch" role="tablist" aria-label={L('Τι δείχνει η λίστα', 'What the list shows')}>
            {(
              [
                ['changes', L('Αλλαγές εξοπλισμού', 'Equipment changes'), shownChanges.length],
                ['all', L('Όλες οι κινήσεις', 'All movements'), undefined],
              ] as const
            ).map(([key, label, n]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activityView === key}
                className={activityView === key ? 'active' : undefined}
                onClick={() => setActivityView(key)}
              >
                {label}
                {n !== undefined && <span>{n}</span>}
              </button>
            ))}
          </div>
          {activityView === 'all' && (
            <>
              <div
                className="dash-columns"
                role="img"
                aria-label={perDay.map(x => `${dayLabel(x.day)}: ${x.n}`).join(', ')}
              >
                {perDay.map(x => (
                  <span key={x.day.getTime()} className="dash-col" title={`${dayLabel(x.day)}: ${x.n}`}>
                    <i style={{height: `${(x.n / perDayMax) * 100}%`}} className={x.n ? '' : 'zero'} />
                  </span>
                ))}
              </div>
              <div className="dash-axis">
                <span>{dayLabel(perDay[0].day)}</span>
                <span>{dayLabel(perDay[perDay.length - 1].day)}</span>
              </div>
            </>
          )}
          {activityView === 'changes' ? (
            <ul
              className="dash-list dash-changes"
              tabIndex={0}
              aria-label={L('Αλλαγές εξοπλισμού', 'Equipment changes')}
            >
              {shownChanges.slice(0, 10).map(c => {
                const first = c.moves[0];
                const Icon = CHANGE_ICON[c.kind];
                const where = [trData(first.from), trData(first.to)].filter(Boolean);
                return (
                  <li key={c.key} className={`change-${c.kind.toLowerCase()}`}>
                    <Icon size={15} />
                    {rowLink(
                      c.moves.length === 1 ? targetOf(first.asset) : {to: groupTarget(c)},
                      <>
                        <b>{changeTitle(c)}</b>
                        <small>
                          {changeLabel(c)}
                          {where.length === 2 && where[0] !== where[1] ? ` · ${where[0]} → ${where[1]}` : ''} ·{' '}
                          {first.at}
                          {first.by ? ` · ${trData(first.by)}` : ''}
                        </small>
                      </>,
                      c.moves.length > 1 ? c.moves.map(m => displayAssetName(m.asset)).join('\n') : undefined,
                    )}
                  </li>
                );
              })}
              {shownChanges.length === 0 && (
                <li className="ok">
                  <span>
                    {L('Καμία αλλαγή εξοπλισμού σε αυτό το διάστημα.', 'No equipment changes in this period.')}
                  </span>
                </li>
              )}
            </ul>
          ) : (
            <ul className="dash-list" tabIndex={0} aria-label={L('Τελευταίες κινήσεις', 'Latest movements')}>
              {shownMovements.slice(0, 10).map(m => (
                <li key={m.id}>
                  <History size={15} />
                  {rowLink(
                    targetOf(m.asset),
                    <>
                      <b>{displayAssetName(m.asset)}</b>
                      <small>
                        {plainStatus(movementText(m.status))} · {trData(m.from)} → {trData(m.to)} · {m.at}
                      </small>
                    </>,
                  )}
                </li>
              ))}
              {shownMovements.length === 0 && (
                <li className="ok">
                  <span>{L('Καμία κίνηση σε αυτό το διάστημα.', 'No movements in this period.')}</span>
                </li>
              )}
            </ul>
          )}
        </section>
      </div>
      {sheet && <AssetSheetDialog barcode={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
