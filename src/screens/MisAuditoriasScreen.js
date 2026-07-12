import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Alert
} from 'react-native';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const TIPO_LABEL = {
  hys: '📋 HyS',
  '5s': '🧹 5S',
  fotografico: '📷 Fotográfico',
};

const TIPO_COLOR = {
  hys: '#378ADD',
  '5s': '#F4A836',
  fotografico: '#9b59b6',
};

export default function MisAuditoriasScreen({ navigation }) {
  const [auditorias, setAuditorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');

  useEffect(() => {
    cargarMisAuditorias();
  }, []);

  const cargarMisAuditorias = async () => {
    setCargando(true);
    try {
      const uid = auth.currentUser.uid;
      const q = query(
        collection(db, 'auditorias'),
        where('userId', '==', uid),
        orderBy('actualizadoEn', 'desc')
      );
      const snap = await getDocs(q);
      const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setAuditorias(lista);
    } catch (error) {
      Alert.alert('Error', 'No se pudieron cargar las auditorías');
    } finally {
      setCargando(false);
    }
  };

  const auditoriasFiltradas = auditorias.filter((a) => {
    const pasaTipo = filtroTipo === 'todos' || a.tipo === filtroTipo;
    const pasaEstado = filtroEstado === 'todos' || a.estado === filtroEstado;
    return pasaTipo && pasaEstado;
  });

  const totalCompletas = auditorias.filter((a) => a.estado === 'completa').length;
  const totalEnProgreso = auditorias.filter((a) => a.estado === 'en_progreso').length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 24, paddingTop: 30 }}>
      <Text style={styles.titulo}>📂 Mis Auditorías</Text>

      <View style={styles.resumenRow}>
        <View style={[styles.resumenCard, { borderColor: '#4cd964' }]}>
          <Text style={styles.resumenNum}>{totalCompletas}</Text>
          <Text style={styles.resumenLabel}>Completas</Text>
        </View>
        <View style={[styles.resumenCard, { borderColor: '#F4A836' }]}>
          <Text style={styles.resumenNum}>{totalEnProgreso}</Text>
          <Text style={styles.resumenLabel}>En progreso</Text>
        </View>
        <View style={[styles.resumenCard, { borderColor: '#B5D4F4' }]}>
          <Text style={styles.resumenNum}>{auditorias.length}</Text>
          <Text style={styles.resumenLabel}>Total</Text>
        </View>
      </View>

      <Text style={styles.filtroTitulo}>Tipo</Text>
      <View style={styles.filtrosRow}>
        {['todos', 'hys', '5s', 'fotografico'].map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.filtroBtn, filtroTipo === t && styles.filtroBtnActivo]}
            onPress={() => setFiltroTipo(t)}
          >
            <Text style={[styles.filtroTxt, filtroTipo === t && styles.filtroTxtActivo]}>
              {t === 'todos' ? 'Todos' : TIPO_LABEL[t]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.filtroTitulo}>Estado</Text>
      <View style={styles.filtrosRow}>
        {['todos', 'completa', 'en_progreso'].map((e) => (
          <TouchableOpacity
            key={e}
            style={[styles.filtroBtn, filtroEstado === e && styles.filtroBtnActivo]}
            onPress={() => setFiltroEstado(e)}
          >
            <Text style={[styles.filtroTxt, filtroEstado === e && styles.filtroTxtActivo]}>
              {e === 'todos' ? 'Todos' : e === 'completa' ? '✅ Completa' : '🔄 En progreso'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.btnRecargar} onPress={cargarMisAuditorias}>
        <Text style={styles.btnRecargarTxt}>🔄 Recargar</Text>
      </TouchableOpacity>

      {cargando ? (
        <ActivityIndicator color="#fff" size="large" style={{ marginTop: 30 }} />
      ) : auditoriasFiltradas.length === 0 ? (
        <Text style={styles.vacio}>No tenés auditorías todavía</Text>
      ) : (
        auditoriasFiltradas.map((a) => {
          const esCompleta = a.estado === 'completa';
          const color = TIPO_COLOR[a.tipo] || '#B5D4F4';
          const fecha = a.actualizadoEn?.toDate
            ? a.actualizadoEn.toDate().toLocaleDateString('es-AR')
            : a.fecha || '-';
          return (
            <View key={a.id} style={[styles.card, { borderLeftColor: color }]}>
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTipo, { color }]}>
                  {TIPO_LABEL[a.tipo] || a.tipo}
                </Text>
                <Text style={[styles.cardEstado, esCompleta ? styles.estadoCompleta : styles.estadoProgreso]}>
                  {esCompleta ? '✅ Completa' : '🔄 En progreso'}
                </Text>
              </View>
              <Text style={styles.cardObra}>{a.obra || 'Sin dirección'}</Text>
              <Text style={styles.cardFecha}>Fecha visita: {a.fecha || '-'}</Text>
              <Text style={styles.cardFecha}>Última actividad: {fecha}</Text>
              {a.tipo === 'fotografico' ? (
                a.cantidadHallazgos != null && (
                  <Text style={styles.cardPuntaje}>Hallazgos: {a.cantidadHallazgos}</Text>
                )
              ) : (
                a.puntaje != null && (
                  <Text style={styles.cardPuntaje}>Puntaje: {a.puntaje}/100</Text>
                )
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a3a5c' },
  titulo: { color: '#fff', fontSize: 24, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  resumenRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  resumenCard: { flex: 1, backgroundColor: '#ffffff14', borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1 },
  resumenNum: { color: '#fff', fontSize: 24, fontWeight: '700' },
  resumenLabel: { color: '#B5D4F4', fontSize: 11, marginTop: 2 },
  filtroTitulo: { color: '#F4A836', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  filtrosRow: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  filtroBtn: { backgroundColor: '#ffffff14', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14, borderWidth: 1, borderColor: '#ffffff22' },
  filtroBtnActivo: { backgroundColor: '#F4A836', borderColor: '#F4A836' },
  filtroTxt: { color: '#B5D4F4', fontSize: 13 },
  filtroTxtActivo: { color: '#1a3a5c', fontWeight: '700' },
  btnRecargar: { alignSelf: 'flex-end', marginBottom: 14 },
  btnRecargarTxt: { color: '#B5D4F4', fontSize: 13 },
  vacio: { color: '#7a99b8', textAlign: 'center', marginTop: 30, fontSize: 14 },
  card: { backgroundColor: '#ffffff14', borderRadius: 12, padding: 14, marginBottom: 12, borderLeftWidth: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  cardTipo: { fontSize: 13, fontWeight: '700' },
  cardEstado: { fontSize: 12, fontWeight: '600' },
  estadoCompleta: { color: '#4cd964' },
  estadoProgreso: { color: '#F4A836' },
  cardObra: { color: '#fff', fontSize: 15, fontWeight: '600', marginBottom: 4 },
  cardFecha: { color: '#B5D4F4', fontSize: 12, marginBottom: 2 },
  cardPuntaje: { color: '#F4A836', fontSize: 13, fontWeight: '700', marginTop: 4 },
});