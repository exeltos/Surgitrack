import {X} from 'lucide-react';
import {tr} from '../../i18n';
import PassCode from '../../modules/scan/PassCode';

/** «Το QR μου» from the account menu: the same one-time QR as on the phone, for a handover at this screen. */
export default function MyPassDialog({onClose}: {onClose: () => void}) {
  return (
    <div
      className="modal-backdrop confirm-dialog-backdrop"
      onMouseDown={e => e.currentTarget === e.target && onClose()}
    >
      <div className="confirm-dialog my-pass-dialog" role="dialog" aria-modal="true" aria-labelledby="my-pass-title">
        <header>
          <h3 id="my-pass-title">{tr('Το QR μου')}</h3>
          <button type="button" className="my-pass-close" onClick={onClose} aria-label={tr('Κλείσιμο')} autoFocus>
            <X size={18} />
          </button>
        </header>
        <PassCode />
      </div>
    </div>
  );
}
