import {useEffect, useState} from 'react';
import {Check, ImagePlus, Save, Trash2} from 'lucide-react';
import PrintPreviewModal from './PrintPreviewModal';
import AppButton from '../ui/AppButton';
import {barcodeLabelHtml, labelPaper, mainShareOf, reserveRightOf} from '../../modules/sterilization/printUtils';
import {useLibraries} from '../../core/LibraryStore';
import {useSurgi} from '../../store/SurgiStore';
import {DEFAULT_LABEL_SETTINGS, type LabelHeader, type LabelSettings, type LabelSize} from '../../core/libraryTypes';
import type {AssetKind, SetAsset, Tool} from '../../types/domain';
import {tr} from '../../i18n';

const SIZES: Array<{id: LabelSize; label: string; mm: string}> = [
  {id: 'SMALL', label: 'Μικρή', mm: '50×25 mm'},
  {id: 'MEDIUM', label: 'Μεσαία', mm: '70×35 mm'},
  {id: 'SHEET', label: 'Τριπλή', mm: '100×58 · 1 μεγάλη + 2 μικρές'},
];
/** Preview zoom that fits each size in the dialog. */
const ZOOM_FOR: Record<LabelSize, number> = {SMALL: 3, MEDIUM: 2.2, SHEET: 1.4};
const HEADERS: Array<{id: LabelHeader; label: string}> = [
  {id: 'BRAND', label: 'SurgiTrack'},
  {id: 'LOGO', label: 'Λογότυπο'},
  {id: 'TEXT', label: 'Κείμενο'},
  {id: 'NONE', label: 'Χωρίς'},
];

/** Shrinks an uploaded logo to a small PNG so it can live in the hospital's settings. */
const logoDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, 360 / img.width, 120 / img.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

type LabelAsset = (Pick<SetAsset, 'barcode' | 'name' | 'department'> & {code?: string}) | Tool;

/** Barcode label preview with its options: size, header (logo / text / none) and details line. */
export default function BarcodeLabelPreview({
  asset,
  kind,
  toolCount,
  onClose,
  saveOnClose,
}: {
  asset: LabelAsset;
  kind: AssetKind;
  toolCount?: number;
  onClose: () => void;
  /** Opened from the hospital's settings: closing keeps the changes as the hospital's default. */
  saveOnClose?: boolean;
}) {
  const libs = useLibraries();
  const {can, currentUser} = useSurgi();
  const saved = {...DEFAULT_LABEL_SETTINGS, ...(libs.systemSettings.label || {})};
  const [settings, setSettings] = useState<LabelSettings>(saved);
  const [zoom, setZoom] = useState(() => ZOOM_FOR[saved.size] || 2.4);
  const [logoError, setLogoError] = useState('');
  // Only the hospital's settings screen changes the label; every print uses what the administrator set there.
  const configure = !!saveOnClose;
  const canSaveDefault = configure && can('studio.manage');
  const changed = JSON.stringify(settings) !== JSON.stringify(saved);
  // Edited here (not just different from the default, which another device may change meanwhile).
  const [edited, setEdited] = useState(false);
  const set = (patch: Partial<LabelSettings>) => {
    setEdited(true);
    setSettings(current => ({...current, ...patch}));
  };
  const paper = labelPaper(settings);
  // The most the label can be enlarged and still show whole in the preview pane (its 4 mm margin around it).
  const [fit, setFit] = useState(4);
  useEffect(() => {
    const pane = document.querySelector<HTMLElement>('.print-preview-body');
    if (!pane) return;
    const measure = () => {
      const pxPerMm = 96 / 25.4;
      const room = (px: number) => Math.max(0, px - 40);
      const most = Math.min(
        room(pane.clientWidth) / ((paper.w + 8) * pxPerMm),
        room(pane.clientHeight) / ((paper.h + 8) * pxPerMm),
      );
      setFit(Math.max(1, Math.floor(most * 5) / 5));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(pane);
    return () => watch.disconnect();
  }, [paper.w, paper.h]);
  const shown = Math.min(zoom, fit);
  const saveDefault = () => {
    libs.updateSystemSettings({label: settings}, currentUser.name, 'Προεπιλογές ετικέτας barcode');
    setEdited(false);
  };
  const close = () => {
    if (saveOnClose && canSaveDefault && edited && changed) saveDefault();
    onClose();
  };

  const aside = (
    <>
      {configure && (
        <>
          <div className="label-option-group">
            <span>{tr('ΜΕΓΕΘΟΣ')}</span>
            <div className="label-segments sizes">
              {SIZES.map(size => (
                <button
                  key={size.id}
                  type="button"
                  className={settings.size === size.id ? 'active' : ''}
                  aria-pressed={settings.size === size.id}
                  onClick={() => {
                    set({size: size.id, width: undefined, height: undefined});
                    setZoom(ZOOM_FOR[size.id]);
                  }}
                >
                  {tr(size.label)}
                  <small>{tr(size.mm)}</small>
                </button>
              ))}
            </div>
          </div>
          <div className="label-option-group">
            <span>{tr('ΧΑΡΤΙ ΕΚΤΥΠΩΤΗ (mm)')}</span>
            <div className="label-numbers">
              <label>
                {tr('Πλάτος')}
                <input
                  type="number"
                  min={20}
                  max={150}
                  value={paper.w}
                  onChange={e => set({width: Number(e.target.value) || undefined})}
                />
              </label>
              <label>
                {tr('Ύψος')}
                <input
                  type="number"
                  min={20}
                  max={150}
                  value={paper.h}
                  onChange={e => set({height: Number(e.target.value) || undefined})}
                />
              </label>
              <label
                title={tr(
                  'Κενό στη δεξιά άκρη κάθε ετικέτας, π.χ. για τη λωρίδα δείκτη που είναι ήδη τυπωμένη στο χαρτί.',
                )}
              >
                {tr('Κενό δεξιά')}
                <input
                  type="number"
                  min={0}
                  max={15}
                  step={0.5}
                  value={reserveRightOf(settings)}
                  onChange={e => set({reserveRight: Number(e.target.value) || undefined})}
                />
              </label>
            </div>
            {settings.size === 'SHEET' && (
              <label className="label-zoom">
                {tr('Μεγάλη ετικέτα')}
                <input
                  type="range"
                  min={35}
                  max={70}
                  step={5}
                  value={mainShareOf(settings)}
                  onChange={e => set({mainShare: Number(e.target.value)})}
                  aria-label={tr('Ύψος μεγάλης ετικέτας')}
                />
                <b>{mainShareOf(settings)}%</b>
              </label>
            )}
          </div>
          <div className="label-option-group">
            <span>{tr('ΚΕΦΑΛΙΔΑ')}</span>
            <div className="label-segments">
              {HEADERS.map(header => (
                <button
                  key={header.id}
                  type="button"
                  className={settings.header === header.id ? 'active' : ''}
                  aria-pressed={settings.header === header.id}
                  onClick={() => set({header: header.id})}
                >
                  {tr(header.label)}
                </button>
              ))}
            </div>
            {settings.header === 'TEXT' && (
              <input
                type="text"
                maxLength={40}
                value={settings.text || ''}
                onChange={e => set({text: e.target.value})}
                placeholder={tr('Π.χ. όνομα νοσοκομείου')}
                aria-label={tr('Κείμενο κεφαλίδας')}
              />
            )}
            {settings.header === 'LOGO' && (
              <div className="label-logo-row">
                {settings.logo && <img src={settings.logo} alt={tr('Λογότυπο')} />}
                <label>
                  <ImagePlus size={14} /> {settings.logo ? tr('Αλλαγή') : tr('Ανέβασμα λογότυπου')}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={async e => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        setLogoError('');
                        set({logo: await logoDataUrl(file)});
                      } catch {
                        setLogoError(tr('Η εικόνα δεν μπόρεσε να διαβαστεί.'));
                      }
                    }}
                  />
                </label>
                {settings.logo && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={tr('Αφαίρεση λογότυπου')}
                    onClick={() => set({logo: undefined})}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            )}
            {logoError && <small className="identity-error">{logoError}</small>}
          </div>
          <label className="label-check">
            <input
              type="checkbox"
              checked={settings.showDetails}
              onChange={e => set({showDetails: e.target.checked})}
            />
            {kind === 'SET' ? tr('Πλήθος εργαλείων') : tr('Χρήσεις')}
          </label>
        </>
      )}
      {configure && (
        <label className="label-zoom">
          {tr('Μεγέθυνση')}
          <input
            type="range"
            min={1}
            max={fit}
            step={0.2}
            value={shown}
            onChange={e => setZoom(Number(e.target.value))}
            aria-label={tr('Μεγέθυνση')}
          />
          <b>{Math.round(shown * 100)}%</b>
        </label>
      )}
      {!configure && (
        <p className="label-default-note">
          {tr(
            'Η ετικέτα (μέγεθος, κεφαλίδα, γραμμή στοιχείων) ορίζεται από τον διαχειριστή στις Ρυθμίσεις → Ετικέτες.',
          )}
        </p>
      )}
    </>
  );

  return (
    <PrintPreviewModal
      compact
      printInWindow
      labelPdf={{html: barcodeLabelHtml(asset, kind, toolCount, settings, 1), widthMm: paper.w, heightMm: paper.h}}
      title={`Barcode ${asset.barcode}`}
      html={barcodeLabelHtml(asset, kind, toolCount, settings, shown)}
      aside={aside}
      onClose={close}
      actions={
        canSaveDefault &&
        (changed ? (
          <AppButton icon={<Save size={15} />} onClick={saveDefault}>
            {tr('Ορισμός ως προεπιλογή νοσοκομείου')}
          </AppButton>
        ) : (
          <span className="label-default-saved">
            <Check size={15} /> {tr('Είναι η προεπιλογή νοσοκομείου')}
          </span>
        ))
      }
    />
  );
}
