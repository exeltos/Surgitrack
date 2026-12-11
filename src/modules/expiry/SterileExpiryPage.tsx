import {displayAssetName} from '../../core/demoNames';
import {statusLabel} from '../../components/ui/statusLabel';
import {SortTh} from '../../components/ui/SortHeader';
import {useTableSort} from '../../components/ui/useTableSort';
import {Link, useSearchParams} from 'react-router-dom';
import {ChevronRight, RotateCcw} from 'lucide-react';
import {useSurgi} from '../../store/SurgiStore';
import PageHeader from '../../components/ui/PageHeader';
import QuickFilters from '../../components/ui/QuickFilters';
import AssetFilterBar from '../../components/assets/AssetFilterBar';
import ScrollableListPanel from '../../components/ui/ScrollableListPanel';
import {ListEmpty} from '../../components/ui/EmptyState';
import StatusBadge from '../../components/ui/StatusBadge';
import AssetTypeIcon from '../../components/assets/AssetTypeIcon';
import {useRememberedState} from '../../core/listMemory';
import {formatExpiry, sterileExpiryList} from '../../core/sterileExpiry';
import ExpiryBadge from '../../components/ui/ExpiryBadge';
import {tr, trData} from '../../i18n';
import AppButton from '../../components/ui/AppButton';
import {askConfirm} from '../../components/ui/confirmService';
import {EXPIRED_RESTERILIZE} from '../../core/notUsedReasons';
import type {ExpiryEntry} from '../../core/sterileExpiry';

const VIEWS = ['ALERT', 'EXPIRING', 'EXPIRED', 'ALL'] as const;
type View = (typeof VIEWS)[number];

/** Sterile Sets and instruments with their expiry: the ones to watch first. On expiry the app only warns. */
export default function SterileExpiryPage() {
  const {sets, tools, role, currentUser, can, sendToSterilization} = useSurgi();
  // A department user sees only their own department's Sets and instruments (none, without a department).
  const departmentUser = role === 'DEPARTMENT';
  const own = departmentUser ? currentUser.department || '' : '';
  const [params] = useSearchParams();
  const initial = (VIEWS as readonly string[]).includes(params.get('view') || '') ? params.get('view')! : 'ALERT';
  const [view, setView] = useRememberedState<string>('expiry.view', initial);
  const [q, setQ] = useRememberedState('expiry.q', '');
  const [department, setDepartment] = useRememberedState('expiry.department', '');
  const all = sterileExpiryList(sets, tools).filter(item => !departmentUser || (!!own && item.department === own));
  const counts = {
    EXPIRING: all.filter(item => item.state === 'EXPIRING').length,
    EXPIRED: all.filter(item => item.state === 'EXPIRED').length,
  };
  // One click picks what to see; the search and the department chosen stay.
  const quick = (next: View) => ({active: view === next, onClick: () => setView(next)});
  const shown = all.filter(
    item =>
      (view === 'ALL' || (view === 'ALERT' ? item.state !== 'OK' : item.state === (view as View))) &&
      (departmentUser || !department || item.department === department) &&
      `${item.name} ${item.barcode} ${item.department || ''}`.toLowerCase().includes(q.toLowerCase()),
  );
  const order = useTableSort(shown, {
    name: item => item.name,
    department: item => trData(item.department),
    place: item => statusLabel(item.assetState),
    until: item => item.sterileUntil,
    left: item => item.daysLeft,
  });
  // Expired or expiring and still at the department: it goes back for reprocessing, no patient, count or use.
  const resendable = (item: ExpiryEntry) =>
    can('department.dispatch') && item.state !== 'OK' && item.assetState === 'IN_DEPARTMENT';
  const toResend = shown.filter(resendable);
  const resend = async (items: ExpiryEntry[]) => {
    if (!items.length) return;
    const sure = await askConfirm({
      title: tr('Αποστολή για επαναποστείρωση'),
      message:
        items.length === 1
          ? tr(
              '{0} · {1}: ηλεκτρονική αποστολή στην Αποστείρωση με αιτιολογία «Επαναποστείρωση λόγω λήξης», χωρίς ασθενή, καταμέτρηση ή χρήση.',
              items[0].barcode,
              displayAssetName(items[0].name),
            )
          : tr(
              '{0} Σετ/εργαλεία: ηλεκτρονική αποστολή στην Αποστείρωση με αιτιολογία «Επαναποστείρωση λόγω λήξης», χωρίς ασθενή, καταμέτρηση ή χρήση.',
              items.length,
            ),
      confirmLabel: tr('Αποστολή'),
    });
    if (sure === false) return;
    items.forEach(item =>
      sendToSterilization(item.kind, item.id, undefined, undefined, [], {}, false, EXPIRED_RESTERILIZE),
    );
  };
  const departments = [...new Set(all.map(item => item.department || '').filter(Boolean))].sort();
  return (
    <div className="tools-list-workspace sterile-expiry-page">
      <PageHeader
        title={tr('Λήξεις αποστείρωσης')}
        description={tr('Σετ και εργαλεία που λήγουν ή έληξαν· όταν λήξουν χρειάζονται νέα επεξεργασία.')}
        actions={
          toResend.length > 0 && (
            <AppButton variant="primary" icon={<RotateCcw size={16} />} onClick={() => void resend(toResend)}>
              {tr('Αποστολή για επαναποστείρωση ({0})', toResend.length)}
            </AppButton>
          )
        }
      />
      <QuickFilters
        items={[
          {key: 'all', label: tr('Όλα'), count: all.length, ...quick('ALL')},
          {
            key: 'alert',
            label: tr('Χρειάζονται προσοχή'),
            count: counts.EXPIRING + counts.EXPIRED,
            ...quick('ALERT'),
          },
          {
            key: 'expiring',
            label: tr('Λήγουν σύντομα'),
            count: counts.EXPIRING,
            tone: 'warn',
            ...quick('EXPIRING'),
          },
          {key: 'expired', label: tr('Έληξαν'), count: counts.EXPIRED, tone: 'bad', ...quick('EXPIRED')},
        ]}
      />
      <div className="asset-list-controls">
        <AssetFilterBar
          query={q}
          onQueryChange={setQ}
          placeholder={tr('Ονομασία ή barcode…')}
          filters={
            own
              ? []
              : [
                  {
                    key: 'department',
                    value: department,
                    placeholder: tr('Όλα τα τμήματα'),
                    options: departments.map(value => ({value, label: trData(value)})),
                    onChange: setDepartment,
                  },
                ]
          }
        />
      </div>
      <ScrollableListPanel ariaLabel={tr('Λήξεις αποστείρωσης')}>
        {shown.length === 0 ? (
          <ListEmpty
            total={view === 'ALL' ? all.length : 0}
            none={{
              title: tr('Τίποτα δεν λήγει σύντομα'),
              description: tr(
                'Εδώ εμφανίζονται τα Σετ και τα εργαλεία στον τελευταίο μήνα της αποστείρωσής τους (10 ημέρες για δίμηνη) και όσα έληξαν.',
              ),
            }}
            onClear={() => {
              setQ('');
              setDepartment('');
              setView('ALL');
            }}
          />
        ) : (
          <table className="asset-registry-table registry-fixed expiry-table">
            <thead>
              <tr>
                <SortTh label={tr('Ονομασία')} sortKey="name" sort={order.sort} onSort={order.toggle} />
                {!departmentUser && (
                  <SortTh
                    className="col-dept"
                    label={tr('Τμήμα')}
                    sortKey="department"
                    sort={order.sort}
                    onSort={order.toggle}
                  />
                )}
                <SortTh
                  className="col-place"
                  label={tr('Θέση')}
                  sortKey="place"
                  sort={order.sort}
                  onSort={order.toggle}
                />
                <SortTh
                  className="col-until"
                  label={tr('Λήξη')}
                  sortKey="until"
                  sort={order.sort}
                  onSort={order.toggle}
                />
                <SortTh
                  className="col-left"
                  label={tr('Υπόλοιπο')}
                  sortKey="left"
                  sort={order.sort}
                  onSort={order.toggle}
                />
                {toResend.length > 0 && (
                  <th className="col-resend">
                    <span className="visually-hidden">{tr('Επαναποστείρωση')}</span>
                  </th>
                )}
                <th className="col-open">
                  <span className="visually-hidden">{tr('Άνοιγμα')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {order.rows.map(item => {
                const to = item.kind === 'SET' ? `/sets/${item.id}` : `/tools/${item.id}`;
                return (
                  <tr key={`${item.kind}:${item.id}`} className={`expiry-row ${item.state.toLowerCase()}`}>
                    <td>
                      <div className="registry-asset-name">
                        <AssetTypeIcon kind={item.kind} framed size={15} />
                        <span>
                          <Link className="row-title-link" to={to}>
                            {displayAssetName(item.name)}
                          </Link>
                          <small className="row-sub">
                            <span className="mono registry-row-barcode">{item.barcode}</span>
                          </small>
                        </span>
                      </div>
                    </td>
                    {!departmentUser && <td className="col-dept">{trData(item.department) || '—'}</td>}
                    <td className="col-place">
                      {/* Where it is, as the same pill as on Sets, for every row. */}
                      <StatusBadge value={item.assetState} />
                    </td>
                    <td className="col-until" data-label={tr('Λήξη')}>
                      {formatExpiry(item.sterileUntil)}
                      {item.sterilizedOn ? (
                        <small className="row-sub">
                          {item.shelfLifeMonths
                            ? tr(
                                'αποστ. {0} · {1} μήνες',
                                formatExpiry(item.sterilizedOn).slice(0, 5),
                                item.shelfLifeMonths,
                              )
                            : tr('αποστ. {0}', formatExpiry(item.sterilizedOn).slice(0, 5))}
                        </small>
                      ) : null}
                    </td>
                    <td>
                      <ExpiryBadge entry={item} />
                    </td>
                    {toResend.length > 0 && (
                      <td className="col-resend">
                        {resendable(item) && (
                          <AppButton
                            className="expiry-resend"
                            size="sm"
                            icon={<RotateCcw size={14} />}
                            onClick={() => void resend([item])}
                            aria-label={tr('Επαναποστείρωση: {0}', item.barcode)}
                          >
                            {tr('Επαναποστείρωση')}
                          </AppButton>
                        )}
                      </td>
                    )}
                    <td>
                      <Link className="icon-link" to={to} aria-label={tr('Άνοιγμα {0}', item.barcode)}>
                        <ChevronRight size={17} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </ScrollableListPanel>
      {view === 'ALERT' && shown.length > 0 && all.length > shown.length && (
        <p className="expiry-rest-note">
          {tr('Τα υπόλοιπα {0} είναι εντός ορίου.', all.length - shown.length)}{' '}
          <button type="button" className="expiry-rest-link" onClick={() => setView('ALL')}>
            {tr('Δείτε όλα')}
          </button>
        </p>
      )}
    </div>
  );
}
