import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider, App as AntApp, theme as antdTheme } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import App from './App';
import { APPEARANCE_PALETTES, AppearanceProvider, useAppearance } from './hooks/useAppearance';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ThemedApplication() {
  const { theme, paletteId } = useAppearance();
  const palette = APPEARANCE_PALETTES.find((item) => item.id === paletteId) || APPEARANCE_PALETTES[0];
  const isDark = theme === 'dark';

  return (
    <ConfigProvider
      locale={ruRU}
      theme={{
        algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: palette.color,
          colorInfo: palette.color,
          colorSuccess: isDark ? '#78A982' : '#64876A',
          colorWarning: '#B58B56',
          colorError: '#B86F65',
          colorText: isDark ? '#E4EBE5' : '#2D3C32',
          colorTextSecondary: isDark ? '#A1AFA5' : '#829087',
          colorBgLayout: isDark ? '#141A17' : '#F3F5F1',
          colorBgContainer: isDark ? '#1D2520' : '#FFFFFF',
          colorBorder: isDark ? '#344239' : '#E8ECE6',
          borderRadius: 10,
          controlHeight: 40,
          fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif',
        },
      }}
    >
      <AntApp>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppearanceProvider>
      <QueryClientProvider client={queryClient}>
        <ThemedApplication />
      </QueryClientProvider>
    </AppearanceProvider>
  </React.StrictMode>
);
