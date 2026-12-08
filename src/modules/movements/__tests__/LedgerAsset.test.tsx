import {afterEach, describe, expect, it} from 'vitest';
import {cleanup, render, screen} from '@testing-library/react';
import LedgerAsset from '../LedgerAsset';
import {setRuntimeDataMode} from '../../../config/dataMode';
import {setI18nLang} from '../../../i18n';

afterEach(() => {
  cleanup();
  setRuntimeDataMode('PRODUCTION');
  setI18nLang('el');
});

describe('a history row’s Set or instrument', () => {
  it('shows the Demo’s name in English in the English UI', () => {
    setRuntimeDataMode('DEMO');
    setI18nLang('en');
    render(<LedgerAsset kind="SET" barcode="S000322" name="ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ" />);
    expect(screen.getByText('Laparoscopic basic Set')).toBeTruthy();
    expect(screen.getByText('S000322')).toBeTruthy();
  });

  it('shows a real hospital’s name as stored', () => {
    setI18nLang('en');
    render(<LedgerAsset kind="SET" barcode="S000322" name="ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ" />);
    expect(screen.getByText('ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ')).toBeTruthy();
  });
});
