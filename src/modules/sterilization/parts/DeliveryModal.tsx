import {displayAssetName} from '../../../core/demoNames';
import {CheckCircle2, Box, Stethoscope, UserRoundCheck, IdCard, UserCheck} from 'lucide-react';
import DeliveryMismatch from './DeliveryMismatch';
import {tr, trData} from '../../../i18n';
import HandoverSignature from '../HandoverSignature';
import NoSignature from './NoSignature';
import type {SterilizationPageState} from '../useSterilizationPage';

export default function DeliveryModal({s}: {s: SterilizationPageState}) {
  const {
    deliverySignatureFree,
    closeDelivery,
    completeDelivery,
    currentUser,
    deliveryDraft,
    deliveryNote,
    receiver,
    receiverMatches,
    receiverCheck,
    receiverAllowed,
    deliveryMismatchReason,
    setDeliveryMismatchReason,
    setDeliveryNote,
    setReceiver,
  } = s;
  return (
    <>
      {deliveryDraft && (
        <div className="modal-backdrop" onMouseDown={closeDelivery}>
          <div
            className="receipt-card-modal workflow-modal workflow-modal-delivery"
            onMouseDown={e => e.stopPropagation()}
          >
            <div className="workflow-modal-head">
              <div className={`ster-kind ${deliveryDraft.kind.toLowerCase()}`}>
                {deliveryDraft.kind === 'SET' ? <Box size={20} /> : <Stethoscope size={20} />}
              </div>
              <div className="workflow-modal-title">
                <h2>
                  {deliveryDraft.asset.barcode} · {displayAssetName(deliveryDraft.asset.name)}
                </h2>
                <p>
                  {tr('Κεντρική Αποστείρωση →') + ' '}
                  {trData(deliveryDraft.asset.department)}
                </p>
              </div>
            </div>
            <div className="workflow-modal-body">
              <div className="delivery-pair">
                <div className="delivery-person confirmed">
                  <UserCheck size={19} />
                  <div>
                    <span>{tr('Παραδίδει')}</span>
                    <strong>{trData(currentUser.name)}</strong>
                    <small>{trData(currentUser.department)}</small>
                  </div>
                </div>
                <div
                  className={`delivery-person ${receiverAllowed && (deliverySignatureFree || receiver) ? 'confirmed' : ''}`}
                >
                  <IdCard size={19} />
                  <div>
                    <span>{tr('Παραλαμβάνει')}</span>
                    <strong>
                      {deliverySignatureFree
                        ? trData(deliveryDraft.asset.department)
                        : receiver && receiverAllowed
                          ? receiver.name
                          : tr('Αναμονή ταυτοποίησης')}
                    </strong>
                    <small>
                      {deliverySignatureFree
                        ? tr('Χωρίς υπογραφή')
                        : receiver && receiverAllowed
                          ? receiver.department
                          : deliveryDraft.asset.department}
                    </small>
                  </div>
                </div>
              </div>
              <section className="delivery-auth">
                {deliverySignatureFree ? (
                  <NoSignature at="DELIVERY" department={deliveryDraft.asset.department || ''} />
                ) : (
                  <>
                    <HandoverSignature
                      autoFocus
                      label={tr('Υπογραφή παραλαμβάνοντα')}
                      department={deliveryDraft.asset.department}
                      signer={receiver}
                      assetIds={[deliveryDraft.asset.id]}
                      onSigned={setReceiver}
                    />
                    {receiver &&
                      (!receiverMatches ? (
                        <DeliveryMismatch
                          personDepartment={receiver.department}
                          department={deliveryDraft.asset.department || ''}
                          allowed={receiverCheck === 'REASON'}
                          reason={deliveryMismatchReason}
                          onReason={setDeliveryMismatchReason}
                        />
                      ) : (
                        <div className="identity-result">
                          <CheckCircle2 size={17} />
                          <div>
                            <strong>{receiver.name}</strong>
                            <span>
                              {receiver.role} · {trData(receiver.department)}
                            </span>
                          </div>
                        </div>
                      ))}
                  </>
                )}
              </section>
              <label className="cycle-note">
                {tr('Παρατήρηση παράδοσης')}
                <textarea
                  value={deliveryNote}
                  onChange={e => setDeliveryNote(e.target.value)}
                  placeholder={tr('Προαιρετική παρατήρηση…')}
                />
              </label>
            </div>
            <div className="modal-actions workflow-modal-actions">
              <button onClick={closeDelivery}>{tr('Ακύρωση')}</button>
              <button className="primary" disabled={!receiverAllowed} onClick={completeDelivery}>
                <UserRoundCheck size={16} /> {tr('Ολοκλήρωση παράδοσης')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
