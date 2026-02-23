import { Redirect } from 'expo-router';
import React from 'react';

const Index = () => {
  // Esta pantalla no muestra nada. Su único trabajo es redirigir
  // al punto de partida de los usuarios no autenticados.
  return <Redirect href="/welcome" />;
};

export default Index;