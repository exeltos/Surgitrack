import {tr} from '../../i18n';
import PassCode from './PassCode';
import {ScanScreen} from './ScanParts';

/** «Το QR μου» as a station of the phone app (see PassCode). */
export default function MyPass({onStations}: {onStations: () => void}) {
  return (
    <ScanScreen title={tr('Το QR μου')} backLabel={tr('Αρχική')} onBack={onStations}>
      <PassCode />
    </ScanScreen>
  );
}
