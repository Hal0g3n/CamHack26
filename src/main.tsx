import '@fontsource/bungee';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './styles/theme.css';
import './styles/dontlook.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary, ReloadMessage } from './ui/ErrorBoundary';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary
      fallback={
        <div className="dl-root text-center">
          <ReloadMessage text="Part of the game did not load. Check your connection, then reload." />
        </div>
      }
    >
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
