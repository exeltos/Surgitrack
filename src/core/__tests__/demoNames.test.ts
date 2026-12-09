import {afterEach, beforeAll, describe, expect, it} from 'vitest';
import {displayAssetName} from '../demoNames';
import {setSampleDataMark} from '../sampleDataMark';
import {setRuntimeDataMode} from '../../config/dataMode';
import {loadEnglish, setI18nLang} from '../../i18n';
import {sets, tools} from '../../data/demo';

const SET = 'ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ';

beforeAll(() => loadEnglish());
afterEach(() => {
  setSampleDataMark(false);
  setRuntimeDataMode('PRODUCTION');
  setI18nLang('el');
});

describe('Set and instrument names on screen', () => {
  it('shows the Demo’s names in English in the English UI', () => {
    setRuntimeDataMode('DEMO');
    setI18nLang('en');
    expect(displayAssetName(SET)).toBe('Laparoscopic basic Set');
    expect(displayAssetName(`S000322 · ${SET}`)).toBe('S000322 · Laparoscopic basic Set');
  });

  it('shows an evaluation Demo’s names (sample data) in English too', () => {
    setSampleDataMark(true);
    setI18nLang('en');
    expect(displayAssetName(SET)).toBe('Laparoscopic basic Set');
  });

  it('keeps the Greek in the Greek UI of the Demo', () => {
    setRuntimeDataMode('DEMO');
    setSampleDataMark(true);
    setI18nLang('el');
    expect(displayAssetName(SET)).toBe(SET);
  });

  it('never translates a real hospital’s names', () => {
    setI18nLang('en');
    expect(displayAssetName(SET)).toBe(SET);
    expect(displayAssetName(`S000322 · ${SET}`)).toBe(`S000322 · ${SET}`);
    expect(displayAssetName(undefined)).toBeUndefined();
  });

  it('leaves a name the glossary cannot translate as stored', () => {
    setRuntimeDataMode('DEMO');
    setI18nLang('en');
    expect(displayAssetName('ΣΕΤ ΑΓΝΩΣΤΟΥ ΟΡΟΥ ΞΥΖ')).toBe('ΣΕΤ ΑΓΝΩΣΤΟΥ ΟΡΟΥ ΞΥΖ');
  });

  it('translates every Set and instrument name of the Demo', () => {
    setRuntimeDataMode('DEMO');
    setI18nLang('en');
    const names = [...new Set([...sets, ...tools].map(asset => asset.name))];
    const greek = names.filter(name => /[Ͱ-Ͽἀ-῿]/.test(displayAssetName(name)));
    expect(greek).toEqual([]);
  });
});
