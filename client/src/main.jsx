// Point d'entrée du site React : on monte <App /> dans <div id="racine">.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
// Les styles communs d'abord : ceux de la boutique et de l'équipe, importés ensuite par leurs gabarits, passent devant.
import './styles/base.css';
import './styles/mouvement.css';
import App from './App.jsx';

createRoot(document.getElementById('racine')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
