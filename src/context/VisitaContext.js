import React, { createContext, useContext, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';

const VisitaContext = createContext(null);

const NOMBRES_MODULOS = {
  AuditoriaHyS: 'Auditoría HyS',
  AuditoriaHyS351: 'Auditoría HyS - Dec. 351/79',
  Auditoria5S: 'Auditoría 5S',
  InformeFotografico: 'Informe Fotográfico',
  ControlDocumental: 'Control Documental',
};

export function VisitaProvider({ children }) {
  const [obra, setObra] = useState('');
  const [fecha, setFecha] = useState('');
  // modulosCompletados: { AuditoriaHyS: { uri, resumen }, Auditoria5S: {...}, ... }
  const [modulosCompletados, setModulosCompletados] = useState({});

  const iniciarVisita = (nuevaObra, nuevaFecha) => {
    setObra(nuevaObra);
    setFecha(nuevaFecha);
  };

  // Copiamos cada PDF a un archivo con nombre único (con timestamp), porque expo-print
  // puede reusar el mismo nombre temporal entre generaciones y pisar el PDF anterior.
  const registrarModuloCompletado = async (clave, uriOriginal, resumen) => {
    try {
      const nombreUnico = `${FileSystem.documentDirectory}informe_${clave}_${Date.now()}.pdf`;
      await FileSystem.copyAsync({ from: uriOriginal, to: nombreUnico });
      setModulosCompletados((prev) => ({
        ...prev,
        [clave]: { uri: nombreUnico, resumen },
      }));
    } catch (error) {
      // Si falla la copia (poco probable), guardamos el original como respaldo
      setModulosCompletados((prev) => ({
        ...prev,
        [clave]: { uri: uriOriginal, resumen },
      }));
    }
  };

  const limpiarVisita = () => {
    setObra('');
    setFecha('');
    setModulosCompletados({});
  };

  const hayVisitaActiva = obra.length > 0 && fecha.length > 0;
  const cantidadCompletados = Object.keys(modulosCompletados).length;

  return (
    <VisitaContext.Provider
      value={{
        obra,
        fecha,
        modulosCompletados,
        hayVisitaActiva,
        cantidadCompletados,
        nombresModulos: NOMBRES_MODULOS,
        iniciarVisita,
        registrarModuloCompletado,
        limpiarVisita,
      }}
    >
      {children}
    </VisitaContext.Provider>
  );
}

export function useVisita() {
  return useContext(VisitaContext);
}