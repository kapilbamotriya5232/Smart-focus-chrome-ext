import { createRoot } from 'react-dom/client';
import Debug from './Debug';
import '../../index.css';

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Debug />);
}
