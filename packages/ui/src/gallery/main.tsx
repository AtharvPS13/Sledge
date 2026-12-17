import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../tokens.css';
import { GalleryApp } from './GalleryApp';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <GalleryApp />
  </StrictMode>,
);
