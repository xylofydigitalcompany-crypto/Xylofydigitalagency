import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { SiteContactSettings } from '../firebase/types';
import { DEFAULT_CONTACT_SETTINGS, subscribeContactSettings } from '../firebase/services';

interface SiteSettingsContextValue {
  contactSettings: SiteContactSettings;
  loaded: boolean;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  contactSettings: DEFAULT_CONTACT_SETTINGS,
  loaded: false,
});

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [contactSettings, setContactSettings] = useState<SiteContactSettings>(DEFAULT_CONTACT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const unsub = subscribeContactSettings((data) => {
      setContactSettings(data);
      setLoaded(true);
    });
    return () => unsub();
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ contactSettings, loaded }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
