import {tr} from '../../i18n';

/**
 * The type of a problem report, the same for everyone (a department or Sterilization): the report is written
 * for the Sterilization supervisor to assess. Sending to Service and declaring a loss change the item's state:
 * the supervisor does them when assessing the report or from «Διαχείριση».
 */
export default function ReportTypeField({
  kind,
  value,
  onChange,
}: {
  kind: 'TOOL' | 'SET';
  value: string;
  onChange: (value: string) => void;
}) {
  const types = ['Βλάβη', 'Φθορά', ...(kind === 'SET' ? ['Έλλειψη'] : []), 'Απώλεια', 'Άλλο'];
  return (
    <label>
      {tr('Τύπος αναφοράς')}
      <select value={types.includes(value) ? value : types[0]} onChange={e => onChange(e.target.value)}>
        {types.map(type => (
          <option key={type} value={type}>
            {tr(type)}
          </option>
        ))}
      </select>
    </label>
  );
}
