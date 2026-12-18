import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface UIContextValue {
  emergencyOpen: boolean;
  openEmergency: () => void;
  closeEmergency: () => void;
  searchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  assistantOpen: boolean;
  assistantPrompt: string;
  openAssistant: (initialPrompt?: string) => void;
  closeAssistant: () => void;
  clearAssistantPrompt: () => void;
  mapsQuotaExceeded: boolean;
  setMapsQuotaExceeded: (value: boolean) => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const openAssistant = useCallback((initialPrompt?: string) => {
    if (initialPrompt) setAssistantPrompt(initialPrompt);
    setAssistantOpen(true);
  }, []);

  return (
    <UIContext.Provider
      value={{
        emergencyOpen,
        openEmergency: () => setEmergencyOpen(true),
        closeEmergency: () => setEmergencyOpen(false),
        searchOpen,
        openSearch: () => setSearchOpen(true),
        closeSearch: () => setSearchOpen(false),
        assistantOpen,
        assistantPrompt,
        openAssistant,
        closeAssistant: () => setAssistantOpen(false),
        clearAssistantPrompt: () => setAssistantPrompt(''),
        mapsQuotaExceeded,
        setMapsQuotaExceeded,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export function useUI(): UIContextValue {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside UIProvider.');
  return ctx;
}
