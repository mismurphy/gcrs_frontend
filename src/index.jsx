import { createRoot } from 'react-dom/client';
import { ConfigProvider } from 'antd';

// styles
import './index.scss';

// project-imports
import App from './App';
import { initGlobalHorizontalScroll } from './utils/globalHorizontalScroll';

import '@fontsource/open-sans/300.css';
import '@fontsource/open-sans/400.css';
import '@fontsource/open-sans/500.css';
import '@fontsource/open-sans/600.css';

// Edge-pan scrolls wide-but-not-tall containers sideways.
initGlobalHorizontalScroll();

const container = document.getElementById('root');
const root = createRoot(container);

// ==============================|| MAIN - REACT DOM RENDER ||============================== //

root.render(
  <ConfigProvider
    // antd v6 blurs the mask by default. backdrop-filter re-blurs the whole
    // viewport every frame of the open/close, and these pages sit behind it
    // with full data grids - it is the most expensive thing in the transition.
    modal={{ mask: { blur: false } }}
  >
    <App />
  </ConfigProvider>
);
