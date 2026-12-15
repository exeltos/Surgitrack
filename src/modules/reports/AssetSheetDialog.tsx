import {useNavigate} from 'react-router-dom';
import {ExternalLink} from 'lucide-react';
import PrintPreviewModal from '../../components/assets/PrintPreviewModal';
import AppButton from '../../components/ui/AppButton';
import {displayAssetName} from '../../core/demoNames';
import {useSurgi} from '../../store/SurgiStore';
import {tr} from '../../i18n';
import {assetSheetHtml} from './assetSheet';
import {useUndoneMovements} from '../../components/assets/useUndoneMovements';

/** The barcode a movement or a report is about: «S000328 · …» or «S000328 …». */
const barcodeOf = (asset: string) => asset.split(' ')[0];

/**
 * The full sheet of the Set or instrument a report row is about (pressed in any report with a barcode), for
 * print or PDF, with «Άνοιγμα καρτέλας» to its own page.
 */
export default function AssetSheetDialog({barcode, onClose}: {barcode: string; onClose: () => void}) {
  const {sets, tools, retiredTools, movements, issues, organizationName} = useSurgi();
  const navigate = useNavigate();
  const undone = useUndoneMovements();
  const set = sets.find(s => s.barcode === barcode);
  const tool = set ? undefined : tools.find(t => t.barcode === barcode);
  const retired = set || tool ? undefined : retiredTools.find(t => t.barcode === barcode);
  const instrument = tool || retired;
  if (!set && !instrument) return null;
  const parent = instrument?.setId ? sets.find(s => s.id === instrument.setId) : undefined;
  const own = movements.filter(m => barcodeOf(m.asset) === barcode);
  // An instrument of a Set travels with it: its Set's movements are its own too, marked as the Set's.
  const ofSet = parent
    ? movements.filter(m => barcodeOf(m.asset) === parent.barcode).map(m => ({...m, ofSet: true}))
    : [];
  const html = assetSheetHtml({
    kind: set ? 'SET' : 'TOOL',
    asset: set ? {...set} : {...instrument!},
    setLabel: parent
      ? `${parent.barcode} · ${displayAssetName(parent.name)}`
      : instrument?.mode === 'STANDALONE'
        ? tr('Μεμονωμένο')
        : undefined,
    members: set ? tools.filter(t => t.setId === set.id) : undefined,
    movements: [...own, ...ofSet],
    issues: issues.filter(i => barcodeOf(i.asset) === barcode),
    hospital: organizationName,
    undone,
  });
  const page = set ? `/sets/${set.id}` : tool ? `/tools/${tool.id}` : undefined;
  return (
    <PrintPreviewModal
      title={`${barcode} · ${displayAssetName((set || instrument)!.name)}`}
      html={html}
      onClose={onClose}
      actions={
        page ? (
          <AppButton icon={<ExternalLink size={16} />} onClick={() => navigate(page)}>
            {tr('Άνοιγμα καρτέλας')}
          </AppButton>
        ) : undefined
      }
    />
  );
}
