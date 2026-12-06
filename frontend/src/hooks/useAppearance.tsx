import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type AppearanceTheme = 'light' | 'dark';

export const APPEARANCE_PALETTES = [
  { id: 'sage', label: 'Шалфей', color: '#52745A', hover: '#42634B', soft: '#EDF3EB' },
  { id: 'ocean', label: 'Океан', color: '#477C96', hover: '#35647C', soft: '#EAF3F7' },
  { id: 'terracotta', label: 'Терракота', color: '#B76F55', hover: '#98563F', soft: '#F8EEE9' },
  { id: 'plum', label: 'Слива', color: '#82699A', hover: '#6B527F', soft: '#F2EDF7' },
] as const;

export type AppearancePalette = (typeof APPEARANCE_PALETTES)[number]['id'];

interface AppearanceState {
  theme: AppearanceTheme;
  paletteId: AppearancePalette;
  setTheme: (theme: AppearanceTheme) => void;
  setPalette: (paletteId: AppearancePalette) => void;
}

const STORAGE_KEY = 'kitchencrm.appearance.v1';
const DEFAULT_THEME: AppearanceTheme = 'light';
const DEFAULT_PALETTE: AppearancePalette = 'sage';

const AppearanceContext = createContext<AppearanceState | null>(null);

function readSavedAppearance(): Pick<AppearanceState, 'theme' | 'paletteId'> {
  if (typeof window === 'undefined') {
    return { theme: DEFAULT_THEME, paletteId: DEFAULT_PALETTE };
  }

  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null') as {
      theme?: string;
      paletteId?: string;
    } | null;

    const theme: AppearanceTheme = saved?.theme === 'dark' ? 'dark' : 'light';
    const paletteId = APPEARANCE_PALETTES.some((palette) => palette.id === saved?.paletteId)
      ? (saved?.paletteId as AppearancePalette)
      : DEFAULT_PALETTE;

    return { theme, paletteId };
  } catch {
    return { theme: DEFAULT_THEME, paletteId: DEFAULT_PALETTE };
  }
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState(readSavedAppearance);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = appearance.theme;
    root.dataset.palette = appearance.paletteId;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
    } catch {
      // Настройки продолжают работать до перезагрузки, даже если хранилище браузера недоступно.
    }
  }, [appearance]);

  const value = useMemo<AppearanceState>(() => ({
    ...appearance,
    setTheme: (theme) => setAppearance((current) => ({ ...current, theme })),
    setPalette: (paletteId) => setAppearance((current) => ({ ...current, paletteId })),
  }), [appearance]);

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceState {
  const context = useContext(AppearanceContext);
  if (!context) {
    throw new Error('useAppearance должен использоваться внутри AppearanceProvider');
  }
  return context;
}
