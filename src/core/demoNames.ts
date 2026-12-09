/**
 * Set and instrument names on screen. A hospital's own names are always shown exactly as it stored them,
 * in every language. Only the Demo's sample hospital (the built-in Demo, the platform's Demo hospital and a
 * prospect's evaluation Demo, all filled from src/data/demo.ts) shows them in English in the English UI,
 * through the glossary, so a visitor reading in English is not met with Greek names everywhere.
 *
 * Display only: stored names, search, matching, barcodes and sort keys keep using the stored (Greek) name.
 */
import {getRuntimeDataMode} from '../config/dataMode';
import {getI18nLang} from '../i18n';
import {translateToEnglish} from './glossary';
import {isSampleData} from './sampleDataMark';

const cache = new Map<string, string>();

const english = (segment: string) => {
  let out = cache.get(segment);
  if (out === undefined) {
    const trimmed = segment.trim();
    out = trimmed && /[Ͱ-Ͽἀ-῿]/.test(trimmed) ? (translateToEnglish(trimmed) ?? segment) : segment;
    // Keep the spacing around a segment as it was (" · " joins parts).
    if (out !== segment) out = segment.replace(trimmed, out);
    cache.set(segment, out);
  }
  return out;
};

/** True when Set and instrument names are shown translated: the Demo's sample data in the English UI. */
export const translatesAssetNames = () => getI18nLang() === 'en' && (isSampleData() || getRuntimeDataMode() === 'DEMO');

/**
 * A Set or instrument name as it is shown: in the English UI of the Demo, its English (each " · "-separated
 * part, so "S000123 · Σετ Λαπαροτομίας" works too); otherwise exactly as stored.
 */
export function displayAssetName<T extends string | null | undefined>(name: T): T {
  if (!name || !translatesAssetNames()) return name;
  if (!name.includes(' · ')) return english(name) as T;
  return name
    .split(/( · )/)
    .map(part => (part === ' · ' ? part : english(part)))
    .join('') as T;
}
