// /nour : un lien direct vers Nour (depuis un e-mail, une affiche). On ouvre le panneau au-dessus du catalogue.
import { useEffect } from 'react';
import { Navigate } from 'react-router';
import { useBoutique } from '../Gabarit.jsx';

export default function NourPage() {
  const { ouvrirNour } = useBoutique();
  useEffect(() => { ouvrirNour(); }, [ouvrirNour]);
  return <Navigate to="/catalogue" replace />;
}
