import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
    .then(() => caches.open('krikbuzz'))
    .then((cache) => cache.addAll(['/', ...[...document.querySelectorAll('script[src], link[rel=stylesheet][href^="/"]')]
      .map((el) => el.getAttribute('src') || el.getAttribute('href'))]))
    .catch(console.error);
}
