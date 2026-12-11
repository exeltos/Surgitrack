import {displayAssetName} from '../../../core/demoNames';
import {useState} from 'react';
import {Undo2} from 'lucide-react';
import {useSurgi} from '../../../store/SurgiStore';
import {returnRefusalText} from '../../../core/stageReturn';
import type {ReturnTargetId} from '../../../core/stageReturn';
import type {AssetKind} from '../../../types/domain';
import AppButton from '../../../components/ui/AppButton';
import {tr, trData} from '../../../i18n';
import {latestMovement} from '../../../core/movementUndo';
import {movementText} from '../../../core/movementText';
import type {ReturnTarget} from '../../../core/stageReturn';

/** A return target as the list shows it, under «Επιστροφή σε»: a stage, or «Τμήμα · <department>». */
const targetLabel = (target: ReturnTarget) =>
  target.id === 'DEPARTMENT' && target.department ? tr('Τμήμα · {0}', trData(target.department)) : trData(target.label);

/**
 * «Επιστροφή σε προηγούμενο στάδιο»: the owner, the hospital admin and the Sterilization supervisor put an
 * item back to an earlier stage (put through a stage by mistake, or received on the wrong tablet), with a reason.
 */
export default function StageReturnModal({
  asset,
  onClose,
}: {
  asset: {kind: AssetKind; id: string; barcode: string; name: string};
  onClose: () => void;
}) {
  const {stageReturnInfo, returnToStage, reopenProcessLoad, movements} = useSurgi();
  const last = latestMovement(movements, asset.barcode);
  const info = stageReturnInfo(asset.kind, asset.id);
  const [stage, setStage] = useState<ReturnTargetId | ''>(info?.targets[0]?.id ?? '');
  const [reason, setReason] = useState('');
  const refusal = info?.refusal ? tr(returnRefusalText(info.refusal)) : '';
  const ready = !!info && !info.refusal && !!stage && !!reason.trim();
  return (
    <div
      className="modal-backdrop confirm-dialog-backdrop"
      onMouseDown={e => e.currentTarget === e.target && onClose()}
    >
      <div className="confirm-dialog" role="dialog" aria-modal="true">
        <header>
          <div className="confirm-icon">
            <Undo2 size={20} />
          </div>
          <div>
            <h3>{tr('Επιστροφή σε στάδιο ή στο τμήμα')}</h3>
            <p>
              {asset.barcode} · {displayAssetName(asset.name)}.{' '}
              {tr('Η κίνηση καταγράφεται στο ιστορικό με την αιτιολογία και μπορεί να αναιρεθεί.')}
            </p>
          </div>
        </header>
        {refusal && <div className="identity-error">{refusal}</div>}
        {stage === 'STERILIZER' && (
          <p className="stage-return-last">
            {tr('Όλο το φορτίο γυρίζει «Στον κλίβανο», σαν να μην πατήθηκε «Τέλος κύκλου».')}
          </p>
        )}
        {stage === 'DEPARTMENT' && !!info?.refund?.length && (
          <p className="stage-return-last stage-return-refund">
            {tr('Επιστρέφονται οι χρήσεις της αποστολής:')}{' '}
            {info.refund
              .map(r =>
                r.limit
                  ? `${r.barcode} ${r.before}/${r.limit} → ${r.after}/${r.limit}`
                  : `${r.barcode} ${r.before} → ${r.after}`,
              )
              .join(' · ')}
          </p>
        )}
        {last && (
          <p className="stage-return-last">
            {tr('Τελευταία κίνηση: «{0}» της {1} ({2}).', movementText(last.status), last.at, trData(last.by))}
          </p>
        )}
        <label className="stage-return-field">
          {tr('Επιστροφή σε')}
          <select value={stage} onChange={e => setStage(e.target.value as ReturnTargetId)} disabled={!!refusal}>
            {info?.targets.map(t => (
              <option key={t.id} value={t.id}>
                {targetLabel(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="stage-return-field">
          {tr('Αιτιολογία')}
          <textarea
            autoFocus
            rows={3}
            value={reason}
            placeholder={tr('π.χ. λάθος σάρωση, άλλο tablet')}
            onChange={e => setReason(e.target.value)}
          />
        </label>
        <footer>
          <AppButton onClick={onClose}>{tr('Ακύρωση')}</AppButton>
          <AppButton
            variant="primary"
            icon={<Undo2 size={16} />}
            disabled={!ready}
            onClick={() => {
              // Back into the sterilizer: the whole load (its cycle is the load's).
              if (
                stage === 'STERILIZER'
                  ? info?.loadId && reopenProcessLoad(info.loadId, reason)
                  : stage && returnToStage(asset.kind, asset.id, stage, reason)
              )
                onClose();
            }}
          >
            {/* Where to is in the list just above: the button stays short so the two buttons fit side by side. */}
            {tr('Επιστροφή')}
          </AppButton>
        </footer>
      </div>
    </div>
  );
}
