// Botón "✨ Mejorar redacción con IA" con la sugerencia y los botones Usar / Dejar el mío.
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useIA } from '../ia/IAProvider';

export default function BotonIA({ valor, onUsar, contexto }) {
  const ia = useIA();
  const [cargando, setCargando] = useState(false);
  const [sugerencia, setSugerencia] = useState('');
  const [error, setError] = useState('');

  const pedir = async () => {
    const texto = (valor || '').trim();
    setSugerencia(''); setError('');
    if (texto.length < 4) { setError('Escribí primero el texto y después tocá el botón.'); return; }
    if (!ia) { setError('El corrector no está disponible.'); return; }
    setCargando(true);
    try {
      setSugerencia(await ia.mejorar(texto, contexto));
    } catch (e) {
      setError('No se pudo mejorar el texto en este momento. Podés seguir con el tuyo.\nDetalle técnico: ' + String(e?.message || e).slice(0, 300));
    }
    setCargando(false);
  };

  return (
    <View>
      <TouchableOpacity style={styles.boton} onPress={pedir} disabled={cargando}>
        {cargando
          ? <ActivityIndicator color="#4A2D8F" />
          : <Text style={styles.botonTxt}>✨ Mejorar redacción con IA</Text>}
      </TouchableOpacity>

      {!!sugerencia && (
        <View style={styles.caja}>
          <Text style={styles.cajaTit}>Sugerencia de la IA (revisala antes de usarla):</Text>
          <Text style={styles.cajaTxt}>{sugerencia}</Text>
          <View style={styles.fila}>
            <TouchableOpacity style={[styles.btn, styles.btnUsar]} onPress={() => { onUsar(sugerencia); setSugerencia(''); }}>
              <Text style={styles.btnUsarTxt}>Usar este texto</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnDejar]} onPress={() => setSugerencia('')}>
              <Text style={styles.btnDejarTxt}>Dejar el mío</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {!!error && (
        <View style={styles.caja}>
          <Text style={styles.errorTxt}>{error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  boton: {
    alignSelf: 'flex-start', marginTop: 8, backgroundColor: '#EFE9FF', borderRadius: 20,
    paddingVertical: 9, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center',
  },
  botonTxt: { color: '#4A2D8F', fontWeight: '700', fontSize: 14 },
  caja: { backgroundColor: '#ffffff', borderRadius: 10, padding: 12, marginTop: 8, borderLeftWidth: 4, borderLeftColor: '#7B5CD6' },
  cajaTit: { color: '#6b7a8c', fontSize: 12, marginBottom: 4 },
  cajaTxt: { color: '#1a3a5c', fontSize: 15, lineHeight: 21 },
  fila: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flex: 1, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  btnUsar: { backgroundColor: '#1a3a5c' },
  btnUsarTxt: { color: '#fff', fontWeight: '700' },
  btnDejar: { backgroundColor: '#e8edf3' },
  btnDejarTxt: { color: '#1a3a5c', fontWeight: '700' },
  errorTxt: { color: '#b3261e', fontSize: 13, lineHeight: 18 },
});
