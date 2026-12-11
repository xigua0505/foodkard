import ReactDOM from 'react-dom/client';
import App from './App';
import { AppProvider } from './store/AppContext';
import { ToastProvider } from './components/Toast';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <ToastProvider>
    <AppProvider>
      <App />
    </AppProvider>
  </ToastProvider>,
);
