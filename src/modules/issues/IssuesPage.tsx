import {displayAssetName} from '../../core/demoNames';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Images,
  MoreHorizontal,
  PackageX,
  Pencil,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {Suspense, useMemo, useState} from 'react';
import {lazyPage} from '../../core/resilience';
import {issueWithdrawn} from '../../core/issueOutcome';
import {useSurgi} from '../../store/SurgiStore';
import AssetFilterBar from '../../components/assets/AssetFilterBar';
import ScrollableListPanel from '../../components/ui/ScrollableListPanel';
import {ListEmpty} from '../../components/ui/EmptyState';
import PageHeader from '../../components/ui/PageHeader';
import {tr, trData} from '../../i18n';
import {useRememberedState} from '../../core/listMemory';
import Spinner from '../../components/ui/Spinner';
import {orderLineFromTool, replacementItems} from '../../core/replacements';
import type {Issue, PurchaseOrderLine} from '../../types/domain';
import OrderDialog from '../replacements/OrderDialog';
import {pieces} from '../replacements/pieces';
import {useConfirm} from '../../components/ui/useConfirm';
import QuickFilters from '../../components/ui/QuickFilters';
import {isReceivable} from '../../core/purchaseReceipt';
import {MoreRows} from '../../components/ui/ProgressiveList';
import {useProgressiveList} from '../../core/useProgressiveList';
import {SortTh} from '../../components/ui/SortHeader';
import {useTableSort} from '../../components/ui/useTableSort';
import {daysSince, parseDisplayDate} from '../../core/displayDate';
import {issueThreads, threadCount} from '../../core/issueThreads';
import {useHasModule} from '../../data/cloud/modulesContext';

/** An open issue older than this many days is "waiting long" (its own card and filter). */
const OLD_ISSUE_DAYS = 7;

/** The colour of a report's kind: damage or loss red, wear amber, a missing piece violet, anything else grey. */
const issueTone = (type: string) =>
  /Βλάβη|Απώλεια/.test(type) && !/Service/.test(type)
    ? 'bad'
    : /Φθορά/.test(type)
      ? 'warn'
      : /Έλλειψη/.test(type)
        ? 'missing'
        : 'neutral';

/** How long an open issue has waited: «Από σήμερα», «1 ημέρα», «N ημέρες». */
const issueAge = (created: string) => {
  const days = daysSince(created) ?? 0;
  return days <= 0 ? tr('Από σήμερα') : days === 1 ? tr('1 ημέρα') : tr('{0} ημέρες', days);
};

const ReplacementsPage = lazyPage(() => import('../replacements/ReplacementsPage'));
import {askDeleteIssue, askEditIssueNote} from '../../components/assets/issueDialogs';
import ActionMenu from '../../components/ui/ActionMenu';
import ResolveIssueDialog from '../../components/assets/ResolveIssueDialog';

export default function IssuesPage() {
  const {
    issues,
    role,
    currentUser,
    can,
    tools,
    retiredTools,
    sets,
    movements,
    purchaseOrders,
    deleteIssue,
    editIssueNote,
    createPurchaseOrder,
  } = useSurgi();
  // Only the hospital admin (or the owner acting as one) deletes a report someone wrote.
  const canDelete = role === 'ADMIN';
  const [ordering, setOrdering] = useState<PurchaseOrderLine[] | null>(null);
  const [confirm, ask] = useConfirm();
  const [resolving, setResolving] = useState<Issue | null>(null);
  const navigate = useNavigate();
  // Sterilization and admins also see the instruments to replace, as a second tab (in a hospital the platform
  // owner gave the Replacements & Orders module).
  const hasReplacements = useHasModule('REPLACEMENTS');
  const hasOrders = useHasModule('ORDERS');
  const withReplacements = can('stock.manage') && hasReplacements;
  const withOrders = can('stock.manage') && hasOrders;
  const [params, setParams] = useSearchParams();
  // Up to three tabs: the reports, the instruments to replace and the purchase orders, each of the last two with
  // its own module (`view=orders` is the old link).
  const askedOrders =
    params.get('tab') === 'orders' || (params.get('tab') === 'replacements' && params.get('view') === 'orders');
  const tab =
    askedOrders && withOrders
      ? 'ORDERS'
      : params.get('tab') === 'replacements' && withReplacements
        ? 'REPLACEMENTS'
        : 'REPORTS';
  const neededReplacements = useMemo(
    () =>
      withReplacements
        ? replacementItems({tools, retiredTools, sets, issues, movements, purchaseOrders}).filter(
            item => item.status === 'NEEDED',
          ).length
        : 0,
    [withReplacements, tools, retiredTools, sets, issues, movements, purchaseOrders],
  );
  const scopedIssues =
    role === 'DEPARTMENT' ? issues.filter(issue => issue.department === currentUser.department) : issues;
  const [q, setQ] = useRememberedState('q', '');
  const [department, setDepartment] = useRememberedState('department', '');
  const [type, setType] = useRememberedState('type', '');
  // The list opens on the open reports; the resolved ones are a click away.
  const [status, setStatus] = useRememberedState('status', 'OPEN');
  const [age, setAge] = useRememberedState('age', '');
  const isOld = (issue: Issue) => issue.status === 'OPEN' && (daysSince(issue.created) ?? 0) > OLD_ISSUE_DAYS;
  const values = (key: 'department' | 'type' | 'status') =>
    [...new Set(scopedIssues.map(i => i[key]).filter(Boolean))].sort();
  const filtered = scopedIssues.filter(
    i =>
      (!department || i.department === department) &&
      (!type || i.type === type) &&
      (!status || i.status === status) &&
      (age !== 'OLD' || isOld(i)) &&
      `${i.asset} ${i.type} ${i.department} ${i.note}`.toLowerCase().includes(q.toLowerCase()),
  );
  // Long lists render in steps as they scroll into view (a large hospital has hundreds of issues).
  // One row per instrument or Set: its reports are grouped over the whole filtered list before sorting and paging.
  const threads = issueThreads(filtered);
  const order = useTableSort(threads, {
    asset: t => t.head.asset,
    note: t => t.head.note,
    created: t => parseDisplayDate(t.head.created)?.getTime(),
    status: t => ([t.head, ...t.earlier].some(x => x.status === 'OPEN') ? 'OPEN' : t.head.status),
  });
  const rows = useProgressiveList(
    order.rows,
    [q, department, type, status, age, order.sort?.key, order.sort?.dir].join('|'),
  );
  // The photos column shows only when some listed issue has photos.
  const withPhotos = filtered.some(i => i.photos?.length);
  /** What an issue is about: the instrument or Set named by its barcode, to open it or order it. */
  const toolsByBarcode = useMemo(
    () => new Map([...tools, ...retiredTools].map(t => [t.barcode, t] as const)),
    [tools, retiredTools],
  );
  const setsByBarcode = useMemo(() => new Map(sets.map(s => [s.barcode, s] as const)), [sets]);
  const subject = (issue: Issue) => {
    const barcode = issue.asset.split(' ')[0];
    const tool = toolsByBarcode.get(barcode);
    const set = tool ? undefined : setsByBarcode.get(barcode);
    return {tool, set, to: tool ? `/tools/${tool.id}` : set ? `/sets/${set.id}` : undefined};
  };
  // The quick filters count within the department/type/search chosen, and set the status (and age) filters.
  const counted = scopedIssues.filter(
    i =>
      (!department || i.department === department) &&
      (!type || i.type === type) &&
      `${i.asset} ${i.type} ${i.department} ${i.note}`.toLowerCase().includes(q.toLowerCase()),
  );
  /** The list shows one row per instrument or Set, so the counts are of instruments and Sets, not of reports. */
  const card = (nextStatus: string, nextAge = '') => ({
    onClick: () => {
      setStatus(nextStatus);
      setAge(nextAge);
    },
    active: status === nextStatus && age === nextAge,
  });
  const tabs =
    withReplacements || withOrders ? (
      <div className="name-check-tabs issues-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === 'REPORTS'}
          className={tab === 'REPORTS' ? 'active' : ''}
          onClick={() => setParams({})}
        >
          <ClipboardList size={16} /> {tr('Προβλήματα')}{' '}
          <b>{threadCount(scopedIssues.filter(i => i.status === 'OPEN'))}</b>
        </button>
        {withReplacements && (
          <button
            role="tab"
            aria-selected={tab === 'REPLACEMENTS'}
            className={tab === 'REPLACEMENTS' ? 'active' : ''}
            onClick={() => setParams({tab: 'replacements'})}
          >
            <PackageX size={16} /> {tr('Αποσύρσεις & αντικαταστάσεις')} <b>{neededReplacements}</b>
          </button>
        )}
        {withOrders && (
          <button
            role="tab"
            aria-selected={tab === 'ORDERS'}
            className={tab === 'ORDERS' ? 'active' : ''}
            onClick={() => setParams({tab: 'orders'})}
          >
            <Truck size={16} /> {tr('Παραγγελίες')} <b>{purchaseOrders.filter(isReceivable).length}</b>
          </button>
        )}
      </div>
    ) : null;
  const goToOrders = () => setParams({tab: 'orders'});
  return (
    <div className="tools-list-workspace">
      <PageHeader
        eyebrow={tr('Παρακολούθηση')}
        title={tr('Εκκρεμότητες')}
        description={
          withReplacements || withOrders
            ? tr('Προβλήματα Σετ και εργαλείων, αποσύρσεις, αντικαταστάσεις και παραγγελίες.')
            : tr('Τα προβλήματα των Σετ και των εργαλείων, μέχρι την επίλυσή τους.')
        }
      />
      {/* The records in the middle, with the whole height; beside them, on the right, the instruments out of order
          (the same on every tab), each opening the instruments to replace by it. */}
      <div className="issues-layout solo">
        {/* A workspace of its own: its header and filters stay still and only its list scrolls, as on the page. */}
        <div className="issues-main tools-list-workspace">
          {tab !== 'REPORTS' ? (
            <Suspense fallback={<Spinner />}>
              <ReplacementsPage
                reason={params.get('reason') || ''}
                onReason={reason => setParams(reason ? {tab: 'replacements', reason} : {tab: 'replacements'})}
                embedded
                tabs={tabs}
                view={tab === 'ORDERS' ? 'ORDERS' : 'ITEMS'}
                onView={view => setParams(view === 'ORDERS' ? {tab: 'orders'} : {tab: 'replacements'})}
              />
            </Suspense>
          ) : (
            <>
              {tabs}
              <QuickFilters
                items={[
                  {key: 'all', label: tr('Όλες'), count: threadCount(counted), ...card('')},
                  {
                    key: 'open',
                    label: tr('Ανοικτές'),
                    count: threadCount(counted.filter(i => i.status === 'OPEN')),
                    tone: 'warn',
                    ...card('OPEN'),
                  },
                  {
                    key: 'old',
                    label: tr('Πάνω από {0} ημέρες', OLD_ISSUE_DAYS),
                    count: threadCount(counted.filter(isOld)),
                    tone: 'bad',
                    ...card('OPEN', 'OLD'),
                  },
                  {
                    key: 'resolved',
                    label: tr('Επιλυμένες'),
                    count: threadCount(counted.filter(i => i.status === 'RESOLVED')),
                    ...card('RESOLVED'),
                  },
                ]}
              />
              <AssetFilterBar
                query={q}
                onQueryChange={setQ}
                placeholder={tr('Εργαλείο/Σετ, barcode, τύπος ή σημείωση…')}
                filters={[
                  ...(role === 'DEPARTMENT'
                    ? []
                    : [
                        {
                          key: 'department',
                          value: department,
                          placeholder: tr('Όλα τα τμήματα'),
                          options: values('department').map(value => ({value, label: value})),
                          onChange: setDepartment,
                        },
                      ]),
                  {
                    key: 'type',
                    value: type,
                    placeholder: tr('Όλοι οι τύποι'),
                    options: values('type').map(value => ({value, label: value})),
                    onChange: setType,
                  },
                ]}
              />
              <ScrollableListPanel ariaLabel={tr('Λίστα εκκρεμοτήτων')}>
                {filtered.length === 0 ? (
                  <ListEmpty
                    total={scopedIssues.length}
                    none={{
                      title: tr('Δεν υπάρχουν εκκρεμότητες'),
                      description: tr(
                        'Όταν κάποιος αναφέρει φθορά, έλλειψη ή απώλεια σε Σετ ή εργαλείο, θα εμφανιστεί εδώ.',
                      ),
                    }}
                    onClear={() => {
                      setQ('');
                      setDepartment('');
                      setType('');
                      setStatus('');
                      setAge('');
                    }}
                  />
                ) : (
                  <table className="asset-registry-table issues-registry-table issues-fixed">
                    <thead>
                      <tr>
                        <SortTh label={tr('Αντικείμενο')} sortKey="asset" sort={order.sort} onSort={order.toggle} />
                        <SortTh label={tr('Σημείωση')} sortKey="note" sort={order.sort} onSort={order.toggle} />
                        <SortTh
                          className="col-created"
                          label={tr('Δηλώθηκε')}
                          sortKey="created"
                          sort={order.sort}
                          onSort={order.toggle}
                        />
                        {withPhotos && <th className="col-photos">{tr('Φωτογραφίες')}</th>}
                        <SortTh
                          className="col-status"
                          label={tr('Κατάσταση')}
                          sortKey="status"
                          sort={order.sort}
                          onSort={order.toggle}
                        />
                        {(withReplacements || withOrders || canDelete) && (
                          <th className="col-actions">
                            <span className="visually-hidden">{tr('Ενέργειες')}</span>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.visible.map(({head: i, earlier}) => {
                        // The thread is open while any of its reports is; it has waited since its oldest open one.
                        const open = [i, ...earlier].filter(x => x.status === 'OPEN');
                        const lead = open[open.length - 1] ?? i;
                        const photos = [i, ...earlier].flatMap(x => x.photos || []);
                        // The earlier reports, newest first; also under the instrument when the note column is hidden.
                        const thread = earlier.length > 0 && (
                          <ol className="issue-thread">
                            {earlier.map(e => (
                              <li key={e.id} className={e.status === 'OPEN' ? 'open' : ''}>
                                <span className="issue-thread-when">
                                  {e.created}
                                  {e.reportedBy ? ` · ${e.reportedBy}` : ''}
                                </span>
                                <span className="issue-thread-text">
                                  {e.type && <b>{trData(e.type)}</b>} {e.note}
                                </span>
                              </li>
                            ))}
                          </ol>
                        );
                        return (
                          <tr key={i.id} className={earlier.length ? 'issue-thread-row' : undefined}>
                            <td>
                              {subject(i).to ? (
                                <Link className="issue-asset" to={subject(i).to!}>
                                  {displayAssetName(i.asset)}
                                </Link>
                              ) : (
                                <strong className="issue-asset">{displayAssetName(i.asset)}</strong>
                              )}
                              <small className="row-sub">
                                {i.type && (
                                  <span className={`issue-type-chip ${issueTone(i.type)}`}>{trData(i.type)}</span>
                                )}
                                {i.department && <span>{trData(i.department)}</span>}
                              </small>
                              {i.note && <small className="issue-note-inline">{i.note}</small>}
                              {thread && <div className="issue-thread-inline">{thread}</div>}
                            </td>
                            <td className="issue-note" title={i.note}>
                              <span>{i.note}</span>
                              {thread}
                            </td>
                            <td>
                              {i.created}
                              {i.reportedBy && <small className="row-sub issue-person">{i.reportedBy}</small>}
                            </td>
                            {withPhotos && (
                              <td>
                                {photos.length ? (
                                  <div className="issue-table-photos">
                                    {photos.slice(0, 3).map(photo => (
                                      <img key={photo.id} src={photo.dataUrl} alt={photo.name} />
                                    ))}
                                    {photos.length > 3 && <span>+{photos.length - 3}</span>}
                                  </div>
                                ) : (
                                  <span className="issue-no-photo">
                                    <Images size={14} />—
                                  </span>
                                )}
                              </td>
                            )}
                            <td className="col-status">
                              {/* An open issue says how long it has waited (orange after a week); a resolved one says so. */}
                              {lead.status === 'OPEN' ? (
                                <span className={`issue-age${isOld(lead) ? ' old' : ''}`}>
                                  {tr('Ανοικτή')} · {issueAge(lead.created)}
                                </span>
                              ) : (
                                <>
                                  <span className="badge">
                                    {issueWithdrawn(i) ? tr('Αποσύρθηκε') : tr('Επιλυμένη')}
                                  </span>
                                  {/* Who made the final assessment (reports closed before it was kept have none). */}
                                  {i.resolvedBy && <small className="row-sub issue-person">{i.resolvedBy}</small>}
                                </>
                              )}
                            </td>
                            {(withReplacements || withOrders || canDelete) && (
                              <td className="issue-actions">
                                <div className="issue-actions-row">
                                  {withReplacements && open.length > 0 && (
                                    <button
                                      type="button"
                                      className="issue-action wide slot-resolve"
                                      title={tr('Επίλυση')}
                                      aria-label={tr('Επίλυση')}
                                      onClick={() => setResolving(open[0])}
                                    >
                                      <CheckCircle2 size={14} />
                                      {tr('Επίλυση')}
                                    </button>
                                  )}
                                  {/* The other actions of the row in one ⋯ menu, so the row keeps one button in view. */}
                                  <span className="slot-more">
                                    <ActionMenu
                                      compact
                                      align="right"
                                      icon={<MoreHorizontal size={16} />}
                                      label={tr('Περισσότερα')}
                                      items={[
                                        ...(subject(i).to
                                          ? [
                                              {
                                                key: 'open',
                                                icon: <ExternalLink size={15} />,
                                                label: tr('Άνοιγμα καρτέλας'),
                                                onSelect: () => navigate(subject(i).to!),
                                              },
                                            ]
                                          : []),
                                        ...(withOrders && subject(i).tool
                                          ? [
                                              {
                                                key: 'order',
                                                icon: <ShoppingCart size={15} />,
                                                label: tr('Παραγγελία αγοράς'),
                                                onSelect: () =>
                                                  setOrdering([orderLineFromTool(subject(i).tool!, trData(i.type))]),
                                              },
                                            ]
                                          : []),
                                        // Each report of the thread keeps its own correction and deletion (dated when several).
                                        ...(canDelete
                                          ? [i, ...earlier].flatMap(r => {
                                              const when = earlier.length ? ` · ${r.created}` : '';
                                              return [
                                                {
                                                  key: `edit-${r.id}`,
                                                  icon: <Pencil size={15} />,
                                                  label: tr('Διόρθωση σημείωσης') + when,
                                                  onSelect: () => askEditIssueNote(r, ask, editIssueNote),
                                                },
                                                {
                                                  key: `delete-${r.id}`,
                                                  icon: <Trash2 size={15} />,
                                                  label: tr('Διαγραφή αναφοράς') + when,
                                                  danger: true,
                                                  onSelect: () => askDeleteIssue(r, ask, deleteIssue),
                                                },
                                              ];
                                            })
                                          : []),
                                      ]}
                                    />
                                  </span>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {rows.hasMore && (
                        <MoreRows
                          colSpan={4 + (withPhotos ? 1 : 0) + (withReplacements || withOrders || canDelete ? 1 : 0)}
                          onVisible={rows.showMore}
                        />
                      )}
                    </tbody>
                  </table>
                )}
              </ScrollableListPanel>
            </>
          )}
        </div>
      </div>
      {ordering && (
        <OrderDialog
          initialLines={ordering}
          onClose={() => setOrdering(null)}
          onSave={(lines, details) =>
            ask({
              title: tr('Καταχώριση παραγγελίας;'),
              message: tr('{0} είδη, {1}.', lines.length, pieces(lines.reduce((sum, line) => sum + line.quantity, 0))),
              confirmLabel: tr('Καταχώριση'),
              onConfirm: () => {
                const number = createPurchaseOrder(lines, details);
                setOrdering(null);
                if (number) goToOrders();
              },
            })
          }
        />
      )}
      {confirm}
      {resolving && (
        <ResolveIssueDialog
          issue={resolving}
          tool={subject(resolving).tool}
          set={subject(resolving).set}
          also={scopedIssues.filter(
            x =>
              x.id !== resolving.id && x.status === 'OPEN' && x.asset.split(' ')[0] === resolving.asset.split(' ')[0],
          )}
          onClose={() => setResolving(null)}
        />
      )}
    </div>
  );
}
