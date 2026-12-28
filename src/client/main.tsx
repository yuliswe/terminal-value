import { createRoot } from 'react-dom/client';
import { App } from '#src/client/App';
import { HelpProvider } from '#src/client/help/HelpProvider';

createRoot(document.getElementById('root')!).render(
  <HelpProvider>
    <App />
  </HelpProvider>
);
