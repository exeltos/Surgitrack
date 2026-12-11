import {useNavigate} from 'react-router-dom';
import {AlertTriangle, ExternalLink, Pencil, Trash2, X} from 'lucide-react';
import AppButton from '../../components/ui/AppButton';
import {useConfirm} from '../../components/ui/useConfirm';
import {askEditIssueNote} from '../../components/assets/issueDialogs';
import {issueWithdrawn} from '../../core/issueOutcome';
import {ISSUE_TYPES} from '../../core/issueTypes';
import {useSurgi} from '../../store/SurgiStore';
import {tr, trData} from '../../i18n';
import {IssueCell} from './loadCells';

/**
 * One damage/loss report in full, opened from its row in Αναφορές: what it is (type, state), who wrote and who
 * assessed it, the whole note and photos, the other reports of the same Set or instrument. The hospital admin
 * corrects the note from here; everyone opens the instrument's or Set's card.
 */
export default function IssueDetailDialog({issueId, onClose}: {issueId: string; onClose: () => void}) {
  const {issues, tools, retiredTools, sets, role, can, currentUser, editIssueNote, editIssueType} = useSurgi();
  const [confirm, ask] = useConfirm();
  const navigate = useNavigate();
  const issue = issues.find(i => i.id === issueId);
  if (!issue) return null;
  const barcode = issue.asset.split(' ')[0];
  const tool = [...tools, ...retiredTools].find(t => t.barcode === barcode);
  const set = tool ? undefined : sets.find(s => s.barcode === barcode);
  const to = tool ? `/tools/${tool.id}` : set ? `/sets/${set.id}` : undefined;
  const status = issue.status === 'OPEN' ? 'Ανοικτή' : issueWithdrawn(issue) ? 'Αποσύρθηκε' : 'Επιλυμένη';
  const others = issues.filter(i => i.id !== issue.id && i.asset.split(' ')[0] === barcode);
  const canEdit = role === 'ADMIN';
  // The type is corrected by the hospital admin or the Sterilization supervisor, from the common list.
  const canEditType = role === 'ADMIN' || !!currentUser.supervisor;
  const types: string[] = ISSUE_TYPES.includes(issue.type as (typeof ISSUE_TYPES)[number])
    ? [...ISSUE_TYPES]
    : [issue.type, ...ISSUE_TYPES];
  // The note's correction opens beside this window, not inside it, so it shows on top of it.
  return (
    <>
      <div
        className="modal-backdrop confirm-dialog-backdrop"
        onMouseDown={e => e.currentTarget === e.target && onClose()}
      >
        <div className="confirm-dialog issue-detail-dialog" role="dialog" aria-modal="true" aria-label={issue.asset}>
          <header>
            <div className="confirm-icon">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h3>{issue.asset}</h3>
              <p className="issue-detail-marks">
                <IssueCell column="type" value={issue.type} />
                <IssueCell column="status" value={status} />
              </p>
            </div>
            <button type="button" className="icon-button" aria-label={tr('Κλείσιμο')} onClick={onClose}>
              <X size={18} />
            </button>
          </header>
          <dl className="issue-detail-fields">
            <dt>{tr('Τύπος')}</dt>
            <dd>
              {canEditType ? (
                <select
                  className="issue-detail-type"
                  aria-label={tr('Αλλαγή τύπου')}
                  value={issue.type}
                  onChange={e => editIssueType(issue.id, e.target.value)}
                >
                  {types.map(type => (
                    <option key={type} value={type}>
                      {trData(type)}
                    </option>
                  ))}
                </select>
              ) : (
                trData(issue.type)
              )}
              {issue.typeBefore && (
                <small className="issue-detail-before">{tr('Πριν: «{0}»', trData(issue.typeBefore))}</small>
              )}
            </dd>
            <dt>{tr('Τμήμα')}</dt>
            <dd>{trData(issue.department) || '—'}</dd>
            <dt>{tr('Δήλωσε')}</dt>
            <dd>
              {issue.reportedBy || '—'} · {issue.created}
            </dd>
            <dt>{tr('Αξιολόγησε')}</dt>
            <dd>
              {issue.status === 'OPEN'
                ? '—'
                : `${issue.resolvedBy || '—'}${issue.resolvedAt ? ` · ${issue.resolvedAt}` : ''}`}
            </dd>
            <dt>{tr('Παρατήρηση')}</dt>
            <dd className="issue-detail-note">
              {issue.note || '—'}
              {issue.editedBy && (
                <small>
                  {tr('Διορθώθηκε')}: {issue.editedBy}
                  {issue.editedAt ? ` · ${issue.editedAt}` : ''}
                </small>
              )}
            </dd>
          </dl>
          {!!issue.photos?.length && (
            <div className="issue-table-photos issue-detail-photos">
              {issue.photos.map(photo => (
                <a key={photo.id} href={photo.dataUrl} target="_blank" rel="noreferrer">
                  <img src={photo.dataUrl} alt={photo.name} />
                </a>
              ))}
            </div>
          )}
          {others.length > 0 && (
            <div className="issue-detail-others">
              <strong>{tr('Άλλες αναφορές για το ίδιο')}</strong>
              <ul>
                {others.map(o => (
                  <li key={o.id}>
                    <span>{o.created}</span> <IssueCell column="type" value={o.type} />{' '}
                    <span>{o.status === 'OPEN' ? tr('Ανοικτή') : tr('Επιλυμένη')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <footer>
            {canEdit && (
              <AppButton icon={<Pencil size={14} />} onClick={() => askEditIssueNote(issue, ask, editIssueNote)}>
                {tr('Διόρθωση σημείωσης')}
              </AppButton>
            )}
            {to ? (
              <AppButton variant="primary" icon={<ExternalLink size={14} />} onClick={() => navigate(to)}>
                {tr('Άνοιγμα καρτέλας')}
              </AppButton>
            ) : (
              // A Set taken out of use went to the recycle bin: it has no card any more, the bin has it.
              can('asset.delete') && (
                <AppButton variant="primary" icon={<Trash2 size={14} />} onClick={() => navigate('/bin')}>
                  {tr('Άνοιγμα στον Κάδο')}
                </AppButton>
              )
            )}
          </footer>
        </div>
      </div>
      {confirm}
    </>
  );
}
