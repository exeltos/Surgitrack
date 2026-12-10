import {useState} from 'react';
import {tr} from '../../../i18n';
import {CROSS_DEPARTMENT_REASONS} from '../../../core/crossDepartmentReasons';

const OTHER = 'Άλλο';

/** Why a person of another department hands over or takes the items: picked from the list, «Άλλο» written. */
export default function CrossDepartmentReason({
  reason,
  onReason,
  label = 'Λόγος εξαίρεσης',
}: {
  reason: string;
  onReason: (value: string) => void;
  label?: string;
}) {
  const preset = (CROSS_DEPARTMENT_REASONS as readonly string[]).includes(reason);
  // «Άλλο» stays picked while its text is still empty.
  const [other, setOther] = useState(!!reason && !preset);
  const choice = preset ? reason : other ? OTHER : '';
  return (
    <div className="cross-department-reason">
      <label>
        {tr(label)}
        <select
          value={choice}
          onChange={e => {
            const value = e.target.value;
            setOther(value === OTHER);
            onReason(value === OTHER ? '' : value);
          }}
        >
          <option value="" disabled>
            {tr('Επιλέξτε λόγο…')}
          </option>
          {CROSS_DEPARTMENT_REASONS.map(x => (
            <option key={x} value={x}>
              {tr(x)}
            </option>
          ))}
          <option value={OTHER}>{tr('Άλλο')}</option>
        </select>
      </label>
      {choice === OTHER && (
        <label>
          {tr('Περιγραφή')}
          <textarea
            autoFocus
            value={reason}
            onChange={e => onReason(e.target.value)}
            placeholder={tr('Υποχρεωτική αιτιολόγηση…')}
          />
        </label>
      )}
    </div>
  );
}
