import {displayAssetName} from '../../../core/demoNames';
import {ArrowRight, Check, CheckCircle2, Clock3, Flame, Layers3, Printer, TriangleAlert, UserCheck} from 'lucide-react';
import {tr, trData} from '../../../i18n';
import {formatDateTime} from '../../../core/displayDate';
import type {SterilizationPageState} from '../useSterilizationPage';
import ShelfLifePicker from './ShelfLifePicker';

type CheckKey = 'cleanDry' | 'functionIntegrity' | 'assembly' | 'packaging' | 'labelIndicator';

/** Mass composition of single instruments: one set of checks for several standalone instruments of one department. */
export default function PrepBatchModal({s}: {s: SterilizationPageState}) {
  const {
    batchPrepOpen,
    batchPrepDepartment,
    batchPrepDepartments,
    batchPrepRows,
    batchPrepEligible,
    batchPrepChosen,
    batchPrepSelected,
    batchPrepChecks,
    batchPrepReady,
    batchPrepShelfLife,
    batchPrepNote,
    batchPrepPrint,
    batchPrepBlocked,
    batchPrepDetail,
    setBatchPrepDetailId,
    reportBatchPrepProblem,
    issues,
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
    currentUser,
    stageEnabled,
  } = s;
  if (!batchPrepOpen) return null;
  const detailIssues = batchPrepDetail
    ? issues.filter(i => i.status === 'OPEN' && i.asset.startsWith(`${batchPrepDetail.barcode} `))
    : [];
  const n = batchPrepChosen.length;
  const checks: Array<{key: CheckKey; title: string; hint: string; shown: boolean}> = [
    {
      key: 'cleanDry',
      title: tr('Καθαρότητα & στέγνωμα'),
      hint: tr('Τα εργαλεία είναι οπτικά καθαρά και πλήρως στεγνά.'),
      shown: !stageEnabled('WASHING'),
    },
    {
      key: 'functionIntegrity',
      title: tr('Ακεραιότητα & λειτουργικότητα'),
      hint: tr('Δεν διαπιστώθηκε βλάβη και η λειτουργία είναι αποδεκτή.'),
      shown: true,
    },
    {
      key: 'assembly',
      title: tr('Επιβεβαίωση εργαλείων'),
      hint: tr('Τα εργαλεία και τα απαιτούμενα μέρη τους έχουν ελεγχθεί.'),
      shown: true,
    },
    {
      key: 'packaging',
      title: tr('Συσκευασία / περιέκτης'),
      hint: tr('Επιλέχθηκε κατάλληλη και ακέραιη συσκευασία ή περιέκτης.'),
      shown: !stageEnabled('PACKAGING'),
    },
    {
      key: 'labelIndicator',
      title: tr('Σήμανση & δείκτης'),
      hint: tr('Η σήμανση και ο απαιτούμενος χημικός δείκτης έχουν τοποθετηθεί.'),
      shown: !stageEnabled('PACKAGING'),
    },
  ];
  return (
    <>
      <div className="modal-backdrop" onMouseDown={closeBatchPrep}>
        <div
          className="receipt-card-modal prep-modal prep-workspace-modal prep-batch-modal"
          onMouseDown={e => e.stopPropagation()}
        >
          <div className="receipt-card-head">
            <span className="asset-type-icon tool ster-kind" aria-hidden="true">
              <Layers3 size={19} />
            </span>
            <div>
              <span>{tr('ΜΑΖΙΚΗ ΣΥΝΘΕΣΗ ΜΕΜΟΝΩΜΕΝΩΝ')}</span>
              <h2>
                {tr('{0} μεμονωμένα εργαλεία', n)}
                {batchPrepDepartment && ` · ${trData(batchPrepDepartment)}`}
              </h2>
              <p>
                <strong>{tr('Ένας έλεγχος για όλα')}</strong>
                {' · '}
                {tr('κάθε εργαλείο καταγράφεται χωριστά στο ιστορικό του και προχωρά προς αποστείρωση.')}
              </p>
            </div>
          </div>
          <div className="prep-workspace-body">
            <aside className="prep-control-panel">
              <div className="prep-meta-line">
                <span title={tr('Προετοιμάζει')}>
                  <UserCheck size={15} />
                  <strong>{trData(currentUser.name)}</strong>
                  <small>{trData(currentUser.department)}</small>
                </span>
                <span title={tr('Ημερομηνία / ώρα')}>
                  <Clock3 size={15} />
                  {formatDateTime()}
                </span>
                <span title={tr('Φυσικά εργαλεία')}>
                  <Layers3 size={15} />
                  {tr('{0} εργαλεία', n)}
                </span>
              </div>
              <section className="prep-card-section prep-quality-section">
                <div className="prep-process-checks">
                  <strong>{tr('Έλεγχοι πριν από την αποστείρωση')}</strong>
                  <small className="prep-batch-hint">{tr('Ισχύουν για όλα τα επιλεγμένα εργαλεία.')}</small>
                  {checks
                    .filter(c => c.shown)
                    .map(c => (
                      <label key={c.key}>
                        <input
                          type="checkbox"
                          checked={batchPrepChecks[c.key]}
                          onChange={e => setBatchPrepChecks(v => ({...v, [c.key]: e.target.checked}))}
                        />
                        <span>
                          <b>{c.title}</b>
                          <small>{c.hint}</small>
                        </span>
                      </label>
                    ))}
                </div>
                {!stageEnabled('PACKAGING') && (
                  <ShelfLifePicker value={batchPrepShelfLife} onChange={setBatchPrepShelfLife} />
                )}
                <label className="prep-note-field">
                  {tr('Παρατήρηση προετοιμασίας')}
                  <textarea
                    value={batchPrepNote}
                    onChange={e => setBatchPrepNote(e.target.value)}
                    placeholder={tr('Προαιρετική παρατήρηση· γράφεται σε κάθε εργαλείο.')}
                  />
                </label>
                <label className={`prep-batch-print ${batchPrepPrint ? 'on' : ''}`}>
                  <input type="checkbox" checked={batchPrepPrint} onChange={e => setBatchPrepPrint(e.target.checked)} />
                  <span>
                    <b>
                      <Printer size={15} /> {tr('Εκτύπωση barcode για κάθε εργαλείο')}
                    </b>
                    <small>{tr('{0} ετικέτες σε μία εκτύπωση', n)}</small>
                  </span>
                </label>
              </section>
            </aside>
            <section className="prep-tools-panel">
              <div className="prep-tools-head prep-tools-toolbar prep-tools-toolbar-refined">
                <div className="prep-tools-heading-block">
                  <div>
                    <strong>{tr('Μεμονωμένα εργαλεία')}</strong>
                    <span>{tr('Μόνο από ένα τμήμα κάθε φορά')}</span>
                  </div>
                </div>
                <div className="prep-tools-toolbar-actions">
                  <span className="prep-tools-progress">
                    {n}/{batchPrepRows.length}
                  </span>
                </div>
              </div>
              <div className="prep-batch-department">
                <select
                  aria-label={tr('Τμήμα')}
                  value={batchPrepDepartment}
                  onChange={e => pickBatchPrepDepartment(e.target.value)}
                >
                  {batchPrepDepartments.map(d => (
                    <option key={d.name} value={d.name}>
                      {trData(d.name)} · {tr('{0} εργαλεία', d.count)}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={selectAllBatchPrep} disabled={!batchPrepEligible.length}>
                  <Check size={15} /> {tr('Όλα')} <span className="prep-batch-pill">{batchPrepEligible.length}</span>
                </button>
                <button type="button" className="subtle" onClick={clearBatchPrep} disabled={!n}>
                  {tr('Κανένα')}
                </button>
              </div>
              <div className="prep-tools-scroll">
                {batchPrepRows.map(tool => {
                  const blocked = batchPrepBlocked(tool);
                  const checked = !blocked && batchPrepSelected.has(tool.id);
                  return (
                    <div
                      key={tool.id}
                      className={`prep-tool-row single ${checked ? 'checked' : ''} ${blocked ? 'prep-batch-locked' : ''}`}
                    >
                      <label className="prep-tool-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={blocked}
                          aria-label={tool.barcode}
                          onChange={() => toggleBatchPrepTool(tool.id)}
                        />
                        <span>{checked ? <Check size={14} /> : null}</span>
                      </label>
                      <div className="prep-tool-main">
                        <span className="mono">{tool.barcode}</span>
                        <strong>{displayAssetName(tool.name)}</strong>
                        <small>
                          {blocked
                            ? tr('Ανοικτή αναφορά · γίνεται χωριστά')
                            : [tool.manufacturer, tool.code].filter(Boolean).join(' · ')}
                        </small>
                      </div>
                      <div className="prep-tool-state">
                        {blocked ? (
                          <span className="prep-missing-chip">{tr('Ανοικτή αναφορά')}</span>
                        ) : (
                          <span className="prep-ok-chip">{tr('Έτοιμο για έλεγχο')}</span>
                        )}
                      </div>
                      <button
                        className="tool-manage-btn subtle prep-attention-action"
                        type="button"
                        onClick={() => setBatchPrepDetailId(tool.id)}
                      >
                        {tr('Λεπτομέρειες') + ' '}
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
          <div className="modal-actions prep-actions">
            <span className="prep-batch-summary">
              {tr('Επιλεγμένα: {0} εργαλεία', n)}
              {batchPrepDepartment && ` · ${trData(batchPrepDepartment)}`}
            </span>
            <button onClick={closeBatchPrep}>{tr('Ακύρωση')}</button>
            <button className="primary" disabled={!batchPrepReady} onClick={completeBatchPrep}>
              <Flame size={16} /> {tr('Ολοκλήρωση · Προς αποστείρωση')} ({n})
            </button>
          </div>
        </div>
      </div>
      {batchPrepDetail && (
        <div className="nested-modal-backdrop" onMouseDown={() => setBatchPrepDetailId(null)}>
          <div className="tool-issue-card prep-manage-card prep-batch-detail" onMouseDown={e => e.stopPropagation()}>
            <span className="eyebrow">{tr('Λεπτομέρειες εργαλείου')}</span>
            <h3>
              {batchPrepDetail.barcode} · {displayAssetName(batchPrepDetail.name)}
            </h3>
            <div className="prep-manage-summary">
              <span>
                {[batchPrepDetail.manufacturer, batchPrepDetail.code].filter(Boolean).join(' · ')}
                {batchPrepDetail.serialNumber ? ` · S/N ${batchPrepDetail.serialNumber}` : ''}
              </span>
            </div>
            <div className="prep-batch-detail-facts">
              <div>
                <small>{tr('Τμήμα')}</small>
                <b>{trData(batchPrepDetail.department || '—')}</b>
              </div>
              <div>
                <small>{tr('Χρήσεις')}</small>
                <b>
                  {batchPrepDetail.uses}
                  {batchPrepDetail.maxUses ? ` / ${batchPrepDetail.maxUses}` : ''}
                </b>
              </div>
            </div>
            {detailIssues.length > 0 ? (
              <div className="prep-manage-open-issues">
                <strong>{tr('Ανοιχτά προβλήματα')}</strong>
                {detailIssues.map(i => (
                  <div key={i.id}>
                    <TriangleAlert size={13} />
                    <span>
                      <b>{trData(i.type)}</b>
                      <small>{i.note}</small>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="prep-batch-detail-ok">
                <CheckCircle2 size={15} /> {tr('Χωρίς ανοικτή αναφορά')}
              </div>
            )}
            {detailIssues.length === 0 && (
              <div className="prep-batch-detail-hint">
                <b>{tr('Βρήκες πρόβλημα κατά τον έλεγχο;')}</b>
                <span>
                  {tr(
                    'Η αναφορά καταγράφεται με φωτογραφίες. Το εργαλείο βγαίνει από τη μαζική σύνθεση και γίνεται χωριστά· τα άλλα συνεχίζουν.',
                  )}
                </span>
              </div>
            )}
            <div className="modal-actions">
              <button type="button" onClick={() => setBatchPrepDetailId(null)}>
                {tr('Κλείσιμο')}
              </button>
              {detailIssues.length === 0 && (
                <button
                  type="button"
                  className="prep-batch-report"
                  onClick={() => reportBatchPrepProblem(batchPrepDetail.id)}
                >
                  <TriangleAlert size={15} /> {tr('Αναφορά προβλήματος')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
