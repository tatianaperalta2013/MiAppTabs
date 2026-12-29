// Pantalla aparte para los informes hechos desde la página web (los chicos, sin usuario).
// No se mezcla con las auditorías de la app.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, StyleSheet, Alert } from 'react-native';
import { collection, getDocs } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  TIPOS_WEB, COLORES_WEB, mapearInformes, filtrarInformes, analizarWeb,
  parsearFecha, fechaTexto, nombreMes,
} from '../utils/analisisWeb';
import { descargarInformeWebPdf } from '../utils/informeWebPdf';

export default function ReportesWebScreen() {
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [todos, setTodos] = useState([]);
  const [modo, setModo] = useState('todo'); // todo | mes | rango
  const [mes, setMes] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [tipo, setTipo] = useState('todos');
  const [empresa, setEmpresa] = useState('todas');
  const [autor, setAutor] = useState('todos');
  const [verTodos, setVerTodos] = useState(false);
  const [generando, setGenerando] = useState(false);

  const cargar = async () => {
    setCargando(true); setError('');
    try {
      const snap = await getDocs(collection(db, 'informesWeb'));
      setTodos(mapearInformes(snap.docs.map((d) => ({ id: d.id, data: d.data() }))));
    } catch (e) {
      const permiso = String(e?.code || e?.message || '').includes('permission');
      setError(permiso
        ? 'No hay permiso para leer los informes web. Revisá que tu usuario sea premium o admin y que en Firebase estén publicadas las reglas de "informesWeb".'
        : 'No se pudieron cargar los informes web. Revisá la conexión.\nDetalle: ' + String(e?.message || e));
    }
    setCargando(false);
  };
  useEffect(() => { cargar(); }, []);

  const meses = useMemo(() => [...new Set(todos.map((x) => `${x.fecha.getFullYear()}-${String(x.fecha.getMonth() + 1).padStart(2, '0')}`))].sort().reverse(), [todos]);
  useEffect(() => { if (!mes && meses.length) setMes(meses[0]); }, [meses]);

  const base = { modo, mes, desde: parsearFecha(desde), hasta: parsearFecha(hasta) };
  if (base.hasta) base.hasta = new Date(base.hasta.getFullYear(), base.hasta.getMonth(), base.hasta.getDate(), 23, 59, 59);

  // Las opciones de empresa y de persona salen solo de los informes web
  const empresas = useMemo(() => [...new Set(filtrarInformes(todos, { ...base, tipo }).map((x) => x.empresa))].sort(), [todos, modo, mes, desde, hasta, tipo]);
  const autores = useMemo(() => [...new Set(filtrarInformes(todos, { ...base, tipo, empresa }).map((x) => x.autor))].sort(), [todos, modo, mes, desde, hasta, tipo, empresa]);
  useEffect(() => { if (empresa !== 'todas' && !empresas.includes(empresa)) setEmpresa('todas'); }, [empresas]);
  useEffect(() => { if (autor !== 'todos' && !autores.includes(autor)) setAutor('todos'); }, [autores]);

  const lista = useMemo(() => filtrarInformes(todos, { ...base, tipo, empresa, autor }), [todos, modo, mes, desde, hasta, tipo, empresa, autor]);
  const r = useMemo(() => analizarWeb(lista), [lista]);

  const textoPeriodo = modo === 'todo' ? 'Desde el principio'
    : modo === 'mes' ? (mes ? nombreMes(mes) : '-')
      : `Del ${desde || '...'} al ${hasta || '...'}`;

  const descargar = async () => {
    setGenerando(true);
    try {
      await descargarInformeWebPdf({
        periodo: textoPeriodo,
        filtros: {
          tipo: tipo === 'todos' ? 'Todos' : TIPOS_WEB[tipo].nombre,
          empresa: empresa === 'todas' ? 'Todas' : empresa,
          autor: autor === 'todos' ? 'Todas las personas' : autor,
        },
        emitidoPor: auth.currentUser?.email?.split('@')[0] || '',
        r,
        lista: lista.map((x) => ({ ...x, tipoNombre: TIPOS_WEB[x.tipo].corto })),
      }, 'Informes web ' + textoPeriodo);
    } catch (e) {
      Alert.alert('No se pudo generar el PDF', String(e?.message || e));
    }
    setGenerando(false);
  };

  if (cargando) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color="#F4A836" size="large" />
        <Text style={styles.gris}>Cargando informes web…</Text>
      </View>
    );
  }

  const maxTipo = Math.max(1, ...r.porTipo.map((t) => t.total));
  const maxColor = Math.max(1, ...Object.values(r.hys.porColor));
  const listaVista = verTodos ? lista : lista.slice(0, 15);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      <Text style={styles.titulo}>🌐 Informes web</Text>
      <Text style={styles.sub}>Lo que mandan desde la página, sin usuario. Aparte de las auditorías de la app.</Text>

      {!!error && (
        <View style={styles.error}>
          <Text style={styles.errorTxt}>{error}</Text>
          <TouchableOpacity onPress={cargar}><Text style={styles.link}>Reintentar</Text></TouchableOpacity>
        </View>
      )}

      {!error && todos.length === 0 && (
        <View style={styles.bloque}>
          <Text style={styles.blanco}>Todavía no llegó ningún informe web.</Text>
          <Text style={styles.gris}>Los datos llegan cuando alguien toca "Descargar PDF" en la página con internet.</Text>
          <TouchableOpacity onPress={cargar}><Text style={styles.link}>Actualizar</Text></TouchableOpacity>
        </View>
      )}

      {todos.length > 0 && (
        <>
          {/* FILTROS */}
          <Text style={styles.filtroTit}>Período</Text>
          <View style={styles.fila}>
            <Chip t="Desde el principio" a={modo === 'todo'} p={() => setModo('todo')} />
            <Chip t="Por mes" a={modo === 'mes'} p={() => setModo('mes')} />
            <Chip t="Por fechas" a={modo === 'rango'} p={() => setModo('rango')} />
          </View>
          {modo === 'mes' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {meses.map((k) => <Chip key={k} t={nombreMes(k)} a={mes === k} p={() => setMes(k)} />)}
              </View>
            </ScrollView>
          )}
          {modo === 'rango' && (
            <View style={[styles.fila, { flexWrap: 'nowrap' }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.gris}>Desde</Text>
                <TextInput style={styles.input} value={desde} onChangeText={setDesde} placeholder="dd/mm/aaaa" placeholderTextColor="#7a99b8" keyboardType="numbers-and-punctuation" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.gris}>Hasta</Text>
                <TextInput style={styles.input} value={hasta} onChangeText={setHasta} placeholder="dd/mm/aaaa" placeholderTextColor="#7a99b8" keyboardType="numbers-and-punctuation" />
              </View>
            </View>
          )}

          <Text style={styles.filtroTit}>Tipo de informe</Text>
          <View style={styles.fila}>
            <Chip t="Todos" a={tipo === 'todos'} p={() => setTipo('todos')} />
            {Object.keys(TIPOS_WEB).map((k) => <Chip key={k} t={TIPOS_WEB[k].corto} a={tipo === k} p={() => setTipo(k)} />)}
          </View>

          <Text style={styles.filtroTit}>Empresa</Text>
          <View style={styles.fila}>
            <Chip t="Todas" a={empresa === 'todas'} p={() => setEmpresa('todas')} />
            {empresas.map((e) => <Chip key={e} t={e} a={empresa === e} p={() => setEmpresa(e)} />)}
          </View>

          <Text style={styles.filtroTit}>Persona que lo hizo</Text>
          <View style={styles.fila}>
            <Chip t="Todas" a={autor === 'todos'} p={() => setAutor('todos')} />
            {autores.map((a) => <Chip key={a} t={a} a={autor === a} p={() => setAutor(a)} />)}
          </View>

          <View style={styles.filaEntre}>
            <Text style={styles.gris}>{textoPeriodo}</Text>
            <TouchableOpacity onPress={cargar}><Text style={styles.link}>↻ Actualizar</Text></TouchableOpacity>
          </View>

          {/* RESUMEN */}
          <View style={styles.tarjetas}>
            <Tarjeta n={r.informes} t="Informes" />
            <Tarjeta n={r.obras} t="Obras" />
            <Tarjeta n={r.autores} t="Personas" />
            <Tarjeta n={r.empresas} t="Empresas" />
          </View>

          <TouchableOpacity style={styles.btnPdf} onPress={descargar} disabled={generando || !lista.length}>
            {generando ? <ActivityIndicator color="#1a3a5c" /> : <Text style={styles.btnPdfTxt}>📄 Descargar estadísticas en PDF</Text>}
          </TouchableOpacity>

          <View style={styles.bloque}>
            <Text style={styles.bloqueTit}>Por tipo de informe</Text>
            {r.porTipo.map((t) => <Barra key={t.k} nombre={t.nombre} v={t.total} max={maxTipo} color={t.color} />)}
          </View>

          <View style={styles.bloque}>
            <Text style={styles.bloqueTit}>Por persona</Text>
            {r.porAutor.map((a) => (
              <View key={a.nombre + a.empresa} style={styles.renglon}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.blanco}>{a.nombre}</Text>
                  <Text style={styles.gris}>{a.empresa} · último {fechaTexto(a.ultima)}</Text>
                </View>
                <Text style={styles.numero}>{a.total}</Text>
              </View>
            ))}
          </View>

          {r.porEmpresa.length > 1 && (
            <View style={styles.bloque}>
              <Text style={styles.bloqueTit}>Por empresa</Text>
              {r.porEmpresa.map((e) => (
                <View key={e.nombre} style={styles.renglon}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.blanco}>{e.nombre}</Text>
                    <Text style={styles.gris}>{e.obras} obra(s)</Text>
                  </View>
                  <Text style={styles.numero}>{e.total}</Text>
                </View>
              ))}
            </View>
          )}

          {r.hys.informes > 0 && (
            <View style={styles.bloque}>
              <Text style={styles.bloqueTit}>HyS · Quincenal, mensual y subcontratistas</Text>
              <Text style={styles.gris}>{r.hys.informes} informe(s) · {r.hys.hallazgos} hallazgo(s)</Text>
              {Object.keys(COLORES_WEB).map((k) => <Barra key={k} nombre={COLORES_WEB[k].nombre} v={r.hys.porColor[k]} max={maxColor} color={COLORES_WEB[k].hex} />)}
              {r.hys.top.length > 0 && <Text style={styles.subTit}>Desvíos que más se repiten</Text>}
              {r.hys.top.slice(0, 10).map((d, i) => (
                <View key={i} style={styles.renglon}>
                  <Text style={[styles.numero, { width: 24, fontSize: 15 }]}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.blanco}>{d.texto}</Text>
                    <Text style={styles.gris}>{d.normativa}</Text>
                    <Text style={styles.naranja}>{d.veces} {d.veces === 1 ? 'vez' : 'veces'} · {d.obras} obra(s){d.graves ? ` · 🔴 ${d.graves} grave(s)` : ''}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {r.mant5s.informes > 0 && (
            <View style={styles.bloque}>
              <Text style={styles.bloqueTit}>5S · Mantenimiento mensual</Text>
              <Text style={styles.gris}>{r.mant5s.informes} informe(s) · {r.mant5s.fotos} foto(s) · ✅ {r.mant5s.bien} bien · ⚠️ {r.mant5s.mejorar} a mejorar</Text>
              {r.mant5s.porS.map((s) => {
                const t = s.bien + s.mejorar;
                return (
                  <View key={s.num} style={styles.renglon}>
                    <Text style={[styles.blanco, { width: 110 }]}><Text style={{ color: s.hex, fontWeight: '800' }}>{s.num}</Text> {s.n}</Text>
                    <Text style={[styles.gris, { flex: 1 }]}>{t ? `✅ ${s.bien}   ⚠️ ${s.mejorar}` : 'sin fotos'}</Text>
                    {t > 0 && <Text style={styles.naranja}>{Math.round((s.mejorar / t) * 100)}% a mejorar</Text>}
                  </View>
                );
              })}
            </View>
          )}

          {r.maq.informes > 0 && (
            <View style={styles.bloque}>
              <Text style={styles.bloqueTit}>Máquinas y herramientas</Text>
              <Text style={styles.gris}>{r.maq.informes} informe(s) · {r.maq.equipos} máquina(s) · ✅ {r.maq.ok} en condiciones · ⚠️ {r.maq.obs} con observaciones · ⛔ {r.maq.fuera} fuera de servicio</Text>
              {r.maq.top.map((e) => (
                <View key={e.nombre} style={styles.renglon}>
                  <Text style={[styles.blanco, { flex: 1 }]}>{e.nombre}</Text>
                  <Text style={styles.gris}>✅ {e.ok}  ⚠️ {e.obs}  ⛔ {e.fuera}</Text>
                </View>
              ))}
            </View>
          )}

          {r.nueva5s.informes > 0 && (
            <View style={styles.bloque}>
              <Text style={styles.bloqueTit}>5S · Nueva implementación</Text>
              <Text style={styles.gris}>{r.nueva5s.informes} informe(s) · avance promedio de cada S</Text>
              {r.nueva5s.porS.map((s) => <Barra key={s.num} nombre={`${s.num} ${s.n}`} v={s.prom || 0} max={100} color={s.hex} sufijo={s.prom == null ? '-' : `${s.prom}%`} />)}
            </View>
          )}

          <View style={styles.bloque}>
            <Text style={styles.bloqueTit}>Listado ({lista.length})</Text>
            {listaVista.map((x) => (
              <View key={x.id} style={styles.renglon}>
                <View style={[styles.etiqueta, { backgroundColor: TIPOS_WEB[x.tipo].color }]}>
                  <Text style={styles.etiquetaTxt}>{TIPOS_WEB[x.tipo].corto}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.blanco}>{x.obra}</Text>
                  <Text style={styles.gris}>{fechaTexto(x.fecha)} · {x.autor} · {x.empresa}</Text>
                </View>
                <Text style={styles.gris}>{x.hallazgos.length} ítems</Text>
              </View>
            ))}
            {lista.length > 15 && (
              <TouchableOpacity onPress={() => setVerTodos(!verTodos)}>
                <Text style={[styles.link, { textAlign: 'center' }]}>{verTodos ? 'Ver menos' : `Ver los ${lista.length}`}</Text>
              </TouchableOpacity>
            )}
            {!lista.length && <Text style={styles.gris}>No hay informes con estos filtros.</Text>}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Chip({ t, a, p }) {
  return (
    <TouchableOpacity style={[styles.chip, a && styles.chipA]} onPress={p}>
      <Text style={[styles.chipTxt, a && styles.chipTxtA]}>{t}</Text>
    </TouchableOpacity>
  );
}
function Tarjeta({ n, t }) {
  return (
    <View style={styles.tarjeta}>
      <Text style={styles.tarjetaN}>{n}</Text>
      <Text style={styles.gris}>{t}</Text>
    </View>
  );
}
function Barra({ nombre, v, max, color, sufijo }) {
  return (
    <View style={styles.barraFila}>
      <Text style={styles.barraNom} numberOfLines={2}>{nombre}</Text>
      <View style={styles.barraFondo}><View style={{ width: `${max ? (v / max) * 100 : 0}%`, backgroundColor: color, height: '100%' }} /></View>
      <Text style={styles.barraNum}>{sufijo != null ? sufijo : v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a3a5c' },
  titulo: { color: '#fff', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  sub: { color: '#B5D4F4', fontSize: 13, textAlign: 'center', marginBottom: 16, marginTop: 4 },
  filtroTit: { color: '#F4A836', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  fila: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  filaEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  chip: { backgroundColor: '#ffffff14', borderRadius: 20, paddingVertical: 7, paddingHorizontal: 12, borderWidth: 1, borderColor: '#ffffff22' },
  chipA: { backgroundColor: '#F4A836', borderColor: '#F4A836' },
  chipTxt: { color: '#B5D4F4', fontSize: 13 },
  chipTxtA: { color: '#1a3a5c', fontWeight: '700' },
  input: { backgroundColor: '#ffffff14', color: '#fff', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: '#ffffff22', marginTop: 4 },
  tarjetas: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tarjeta: { flex: 1, backgroundColor: '#ffffff14', borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#2E86AB' },
  tarjetaN: { color: '#fff', fontSize: 22, fontWeight: '800' },
  btnPdf: { backgroundColor: '#F4A836', borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginBottom: 12 },
  btnPdfTxt: { color: '#1a3a5c', fontSize: 15, fontWeight: '700' },
  bloque: { backgroundColor: '#ffffff0d', borderRadius: 12, padding: 12, marginBottom: 12 },
  bloqueTit: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  subTit: { color: '#7a99b8', fontSize: 11, textTransform: 'uppercase', fontWeight: '700', marginTop: 10, marginBottom: 2 },
  renglon: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#ffffff10' },
  blanco: { color: '#fff', fontSize: 14 },
  gris: { color: '#9fb6cf', fontSize: 12, marginTop: 2 },
  naranja: { color: '#F4A836', fontSize: 12, fontWeight: '700', marginTop: 2 },
  numero: { color: '#F4A836', fontSize: 18, fontWeight: '800', textAlign: 'center' },
  link: { color: '#B5D4F4', fontSize: 13, textDecorationLine: 'underline', marginTop: 6 },
  etiqueta: { borderRadius: 6, paddingVertical: 3, paddingHorizontal: 6, minWidth: 70, alignItems: 'center' },
  etiquetaTxt: { color: '#fff', fontSize: 10, fontWeight: '700' },
  barraFila: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  barraNom: { color: '#B5D4F4', fontSize: 12, width: 120 },
  barraFondo: { flex: 1, height: 14, backgroundColor: '#ffffff10', borderRadius: 4, overflow: 'hidden' },
  barraNum: { color: '#fff', fontSize: 12, fontWeight: '700', width: 36, textAlign: 'right' },
  error: { backgroundColor: '#E3061322', borderColor: '#E30613', borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12 },
  errorTxt: { color: '#fff', fontSize: 13, lineHeight: 19 },
});
