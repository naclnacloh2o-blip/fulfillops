import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { applyTheme, getSystemTheme, readThemePreference } from './shared/ui/theme';
import './styles.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Không tìm thấy phần tử gốc của ứng dụng.');
}

const themePreference = readThemePreference();
applyTheme(themePreference === 'system' ? getSystemTheme() : themePreference);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
