import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './assets/styles/main.css';
import App from './App.jsx';
import { CartProvider } from './assets/context/CartContext.jsx';
import { AuthProvider } from './assets/context/AuthContext.jsx';
import { StoreSettingsProvider } from './assets/context/StoreSettingsContext.jsx';


createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <StoreSettingsProvider>
            <App />
          </StoreSettingsProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
