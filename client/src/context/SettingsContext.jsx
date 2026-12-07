import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { DEFAULT_WHY } from '../../../shared/homepage.mjs';
import { DEFAULT_IMAGES } from '../../../shared/rules.mjs';
import { SIZES } from '../../../shared/sizes.mjs';
import { api } from '../api/client.js';

/** Store settings (VAT, delivery, offer, sizes) loaded once from the API. */
const SettingsContext = createContext(null);

const FALLBACK = {
  ...DEFAULT_IMAGES,
  homeSlides: [], whyBamboo: DEFAULT_WHY,
  vatRate: 15, installVatRate: 5, installRate: 350,
  delivery: { dhaka: 120, outside: 250 },
  discount: { active: false, minQty: 3, pct: 0 },
  sizes: SIZES
};

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK);
  const [settingsReady, setSettingsReady] = useState(false);
  const [settingsError, setSettingsError] = useState(null);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const request = ++seq.current;
    setSettingsReady(false); setSettingsError(null);
    try {
      const data = await api.settings();
      if (request === seq.current) { setSettings({ ...FALLBACK, ...data, sizes: SIZES }); setSettingsReady(true); }
    } catch(e) { if (request === seq.current) setSettingsError(e); }
  }, []);
  useEffect(() => { reload(); return () => { seq.current++; }; }, [reload]);
  return <SettingsContext.Provider value={{ settings, setSettings, reload, settingsReady, settingsError }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
