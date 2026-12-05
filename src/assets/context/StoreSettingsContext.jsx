import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/api.js';
import { DEFAULT_STORE_SETTINGS, StoreSettingsContext } from './storeSettings.js';

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_STORE_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const refreshSettings = useCallback(async () => {
    const result = await apiRequest('/settings');
    if (result?.settings) setSettings({ ...DEFAULT_STORE_SETTINGS, ...result.settings });
    setSettingsLoaded(true);
    return result?.settings;
  }, []);

  useEffect(() => {
    let mounted = true;
    apiRequest('/settings').then((result) => {
      if (mounted && result?.settings) setSettings({ ...DEFAULT_STORE_SETTINGS, ...result.settings });
    }).catch(() => {}).finally(() => { if (mounted) setSettingsLoaded(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    document.title = settings.websiteTitle || DEFAULT_STORE_SETTINGS.websiteTitle;
  }, [settings.websiteTitle]);

  const value = useMemo(() => ({ settings, settingsLoaded, refreshSettings }), [settings, settingsLoaded, refreshSettings]);
  return <StoreSettingsContext.Provider value={value}>{children}</StoreSettingsContext.Provider>;
}
