import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadSiteData } from './data/store';

const root = createRoot(document.getElementById('root'));

loadSiteData().finally(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
