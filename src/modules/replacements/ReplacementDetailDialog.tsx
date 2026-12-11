import {useNavigate} from 'react-router-dom';
import {ExternalLink, Layers, Wrench, X} from 'lucide-react';
import AppButton from '../../components/ui/AppButton';
import {displayAssetName} from '../../core/demoNames';
import {REASON_LABEL, type ReplacementItem} from '../../core/replacements';
import {tr, trData} from '../../i18n';

/**
 * One instrument of «Αποσύρσεις & αντικαταστάσεις» in full, opened from its row: the whole names the table cuts
 * (instrument, Set, who withdrew it), why it is listed, what waits in Stock, and a way to its card and its Set's.
 */
export default function ReplacementDetailDialog({
  item,
  status,
  withdrawnBy,
  onClose,
}: {
  item: ReplacementItem;
  status: string;
  withdrawnBy?: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const {tool, set} = item;
  const types = item.issueTypes.filter(t => !REASON_LABEL.DAMAGED.includes(t));
  return (
    <div
      className="modal-backdrop confirm-dialog-backdrop"
      onMouseDown={e => e.currentTarget === e.target && onClose()}
    >
      <div
        className="confirm-dialog issue-detail-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={displayAssetName(tool.name)}
      >
        <header>
          <div className="confirm-icon">
            <Wrench size={20} />
          </div>
          <div>
            <h3>{displayAssetName(tool.name)}</h3>
            <p className="issue-detail-marks">
              <span className={`replacement-reason r-${item.reason}`}>{tr(REASON_LABEL[item.reason])}</span>
              <span className={`replacement-status s-${item.status}`}>{status}</span>
            </p>
          </div>
          <button type="button" className="icon-button" aria-label={tr('Κλείσιμο')} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <dl className="issue-detail-fields">
          <dt>{tr('Εργαλείο')}</dt>
          <dd>
            <span className="mono">{tool.barcode}</span>
            {tool.code ? ` · ${tool.code}` : ''}
            {tool.manufacturer ? ` · ${tool.manufacturer}` : ''}
          </dd>
          <dt>{tr('Σετ')}</dt>
          <dd>
            {set ? (
              <>
                <span className="mono">{set.barcode}</span> {displayAssetName(set.name)}
              </>
            ) : (
              '—'
            )}
          </dd>
          <dt>{tr('Τμήμα')}</dt>
          <dd>{trData(item.department || '') || '—'}</dd>
          {types.length > 0 && (
            <>
              <dt>{tr('Τύπος')}</dt>
              <dd>{types.map(trData).join(' · ')}</dd>
            </>
          )}
          {item.issueNote && (
            <>
              <dt>{tr('Παρατήρηση')}</dt>
              <dd className="issue-detail-note">{item.issueNote}</dd>
            </>
          )}
          {withdrawnBy && (
            <>
              <dt>{tr('Αξιολόγησε')}</dt>
              <dd>{trData(withdrawnBy)}</dd>
            </>
          )}
          {item.since && (
            <>
              <dt>{tr('Από')}</dt>
              <dd>{item.since}</dd>
            </>
          )}
          <dt>{tr('Απόθεμα')}</dt>
          <dd>{item.stock.length ? item.stock.map(s => s.barcode).join(', ') : tr('Όχι')}</dd>
        </dl>
        <footer>
          {set && (
            <AppButton icon={<Layers size={14} />} onClick={() => navigate(`/sets/${set.id}`)}>
              {tr('Καρτέλα Σετ')}
            </AppButton>
          )}
          <AppButton variant="primary" icon={<ExternalLink size={14} />} onClick={() => navigate(`/tools/${tool.id}`)}>
            {tr('Καρτέλα εργαλείου')}
          </AppButton>
        </footer>
      </div>
    </div>
  );
}
