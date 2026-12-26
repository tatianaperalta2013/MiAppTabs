// Corrector de redacción con IA para la app.
// La IA de Google (Firebase AI Logic) exige App Check con reCAPTCHA, que solo funciona en una página web.
// Por eso la app carga una página oculta (docs/ia/index.html, publicada en GitHub Pages) dentro de un WebView
// invisible y le pide los textos por mensajes. No muestra nada en pantalla.
import React, { createContext, useCallback, useContext, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

const URL_IA = 'https://tatianaperalta2013.github.io/MiAppTabs/ia/';
const ESPERA_MAX = 40000; // 40 segundos

const IAContext = createContext(null);

export function IAProvider({ children }) {
  const webRef = useRef(null);
  const listo = useRef(false);
  const cola = useRef([]); // pedidos que llegaron antes de que cargue la página
  const pendientes = useRef({}); // id -> { resolve, reject, timer }

  const enviar = (id, texto, contexto) => {
    const js = `window.mejorarIA && window.mejorarIA(${JSON.stringify(id)}, ${JSON.stringify(texto)}, ${JSON.stringify(contexto || '')}); true;`;
    webRef.current?.injectJavaScript(js);
  };

  const onMessage = (e) => {
    let msg;
    try { msg = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (msg.tipo === 'listo') {
      listo.current = true;
      cola.current.forEach((p) => enviar(p.id, p.texto, p.contexto));
      cola.current = [];
      return;
    }
    const p = pendientes.current[msg.id];
    if (!p) return;
    clearTimeout(p.timer);
    delete pendientes.current[msg.id];
    if (msg.ok) p.resolve(msg.texto);
    else p.reject(new Error(msg.error || 'error'));
  };

  const fallarTodo = (motivo) => {
    listo.current = false;
    Object.keys(pendientes.current).forEach((id) => {
      const p = pendientes.current[id];
      clearTimeout(p.timer);
      p.reject(new Error(motivo));
    });
    pendientes.current = {};
    cola.current = [];
  };

  const mejorar = useCallback((texto, contexto) => new Promise((resolve, reject) => {
    const id = String(Date.now()) + Math.random().toString(36).slice(2, 7);
    const timer = setTimeout(() => {
      delete pendientes.current[id];
      cola.current = cola.current.filter((p) => p.id !== id);
      reject(new Error('Tiempo de espera agotado. Revisá la conexión a internet.'));
      webRef.current?.reload();
    }, ESPERA_MAX);
    pendientes.current[id] = { resolve, reject, timer };
    if (listo.current) enviar(id, texto, contexto);
    else {
      cola.current.push({ id, texto, contexto });
      webRef.current?.reload();
    }
  }), []);

  return (
    <IAContext.Provider value={{ mejorar }}>
      {children}
      <View style={styles.oculto} pointerEvents="none">
        <WebView
          ref={webRef}
          source={{ uri: URL_IA }}
          onMessage={onMessage}
          onError={() => fallarTodo('No se pudo conectar con el corrector. Revisá la conexión a internet.')}
          onHttpError={() => fallarTodo('El corrector no está disponible en este momento.')}
          onLoadStart={() => { listo.current = false; }}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled
        />
      </View>
    </IAContext.Provider>
  );
}

export function useIA() {
  return useContext(IAContext);
}

const styles = StyleSheet.create({
  oculto: { position: 'absolute', width: 1, height: 1, left: -10, top: -10, opacity: 0, overflow: 'hidden' },
});
