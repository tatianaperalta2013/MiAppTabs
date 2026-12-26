import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  ActivityIndicator, Alert, TextInput,
} from 'react-native';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { analizarFalencias } from '../utils/analisisFalencias';
import { descargarInformePdf } from '../utils/informePdf';

// ============================================================
// CONFIGURACIÓN
// Emails de los usuarios que entran en los reportes.
// Si la lista queda vacía, se incluyen TODOS los usuarios.
// Escribir los emails en minúscula, entre comillas y separados por coma.
// ============================================================
const USUARIOS_REPORTE = [
  // 'tu-email@gmail.com',
  // 'email-de-erica@gmail.com',
];

const TIPOS = {
  hys: { label: '📋 HyS', corto: 'HyS', color: '#378ADD' },
  hys351: { label: '🏭 HyS 351/79', corto: '351/79', color: '#1ABC9C' },
  '5s': { label: '🧹 5S', corto: '5S', color: '#F4A836' },
  fotografico: { label: '📷 Fotográfico', corto: 'Foto', color: '#9B59B6' },
  web: { label: '🌐 Informes web', corto: 'Web', color: '#2E86AB' },
};

const COLORES_HALLAZGO = {
  rojo: { nombre: 'Grave', hex: '#E30613' },
  naranja: { nombre: 'Insegura reiterada', hex: '#FF7A00' },
  amarillo: { nombre: 'Insegura', hex: '#FFD600' },
  verde: { nombre: 'Segura', hex: '#00C853' },
};

const NOMBRE_INFORME_WEB = {
  quincenal: 'Quincenal',
  mensual: 'Mensual',
  nueva5s_obra: '5S Nueva impl. · Obra',
  nueva5s_panol: '5S Nueva impl. · Pañol',
  mant5s_obra: '5S Mensual · Obra',
  mant5s_panol: '5S Mensual · Pañol',
};
const CORTO_INFORME_WEB = {
  quincenal: 'Web Q',
  mensual: 'Web M',
  nueva5s_obra: '5S-N Obra',
  nueva5s_panol: '5S-N Pañol',
  mant5s_obra: '5S-M Obra',
  mant5s_panol: '5S-M Pañol',
};
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

// ---------- utilidades ----------

function normalizar(texto) {
  return (texto || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// "dd/mm/aaaa" -> Date (o null si no se puede leer)
function parsearFecha(texto) {
  if (!texto) return null;
  const partes = String(texto).trim().split(/[\/\-\.]/);
  if (partes.length !== 3) return null;
  const dia = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10) - 1;
  let anio = parseInt(partes[2], 10);
  if (anio < 100) anio += 2000;
  const d = new Date(anio, mes, dia);
  if (isNaN(d.getTime()) || d.getDate() !== dia) return null;
  return d;
}

function aMillis(ts) {
  if (!ts) return 0;
  if (ts.toMillis) return ts.toMillis();
  if (ts.toDate) return ts.toDate().getTime();
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

function claveMes(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nombreMes(clave) {
  const [anio, mes] = clave.split('-');
  return `${MESES[parseInt(mes, 10) - 1]} ${anio}`;
}

function formatearFecha(d) {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function promedio(lista) {
  if (lista.length === 0) return null;
  return Math.round(lista.reduce((a, b) => a + b, 0) / lista.length);
}

// "tatiana peralta" -> "Tatiana Peralta"
function nombrePropio(texto) {
  return String(texto || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/(^|\s)\S/g, (l) => l.toUpperCase());
}

function colorPuntaje(p) {
  if (p == null) return '#7a99b8';
  if (p < 50) return '#E30613';
  if (p < 80) return '#F4A836';
  return '#4cd964';
}

// ---------- pantalla ----------

export default function ReportesScreen() {
  const [cargando, setCargando] = useState(true);
  const [todas, setTodas] = useState([]);
  const [nombres, setNombres] = useState({});
  const [emails, setEmails] = useState({});

  // filtros
  const [periodo, setPeriodo] = useState('mes'); // 'todo' | 'mes' | 'rango'
  const [mesActual, setMesActual] = useState(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });
  const [desdeTxt, setDesdeTxt] = useState('');
  const [hastaTxt, setHastaTxt] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroUsuario, setFiltroUsuario] = useState('todos');
  const [filtroEmpresa, setFiltroEmpresa] = useState('todas');
  const [filtroInformeWeb, setFiltroInformeWeb] = useState('todos');

  // Oferta de descarga: aparece cada vez que se cambia lo que se quiere ver
  const [ofrecerPdf, setOfrecerPdf] = useState(false);
  const [generandoPdf, setGenerandoPdf] = useState(false);
  const primeraVez = useRef(true);

  useEffect(() => {
    cargar();
  }, []);

  const cargar = async () => {
    setCargando(true);
    try {
      const snap = await getDocs(collection(db, 'auditorias'));
      const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      // Informes fotográficos hechos desde la página web (sin usuario)
      try {
        const snapWeb = await getDocs(collection(db, 'informesWeb'));
        snapWeb.docs.forEach((d) => {
          const w = d.data();
          lista.push({
            id: 'web_' + d.id,
            tipo: 'web',
            estado: 'completa',
            obra: w.obra,
            obraNormalizada: w.obraNormalizada,
            fecha: w.fecha,
            hallazgos: Array.isArray(w.hallazgos) ? w.hallazgos : [],
            cantidadHallazgos: w.cantidadHallazgos || 0,
            autorWeb: nombrePropio(w.autor) || 'Sin nombre',
            empresa: (w.empresa || '').trim() || 'Sin empresa',
            informeId: w.informeId,
            tipoInforme: w.tipoInforme || 'sin_tipo',
            periodoWeb: w.periodo || '',
            creadoEn: w.creadoEn,
            actualizadoEn: w.creadoEn,
          });
        });
      } catch (errWeb) {
        console.log('No se pudieron leer los informes web:', errWeb);
      }
      setTodas(lista);

      const uids = [...new Set(lista.map((a) => a.userId).filter(Boolean))];
      const n = {};
      const e = {};
      await Promise.all(
        uids.map(async (uid) => {
          try {
            const u = await getDoc(doc(db, 'usuarios', uid));
            if (u.exists()) {
              n[uid] = nombrePropio(u.data().nombre) || u.data().email || uid;
              e[uid] = (u.data().email || '').toLowerCase();
            } else {
              n[uid] = uid.substring(0, 8);
            }
          } catch (err) {
            n[uid] = uid.substring(0, 8);
          }
        })
      );
      setNombres(n);
      setEmails(e);
    } catch (error) {
      console.log('Error cargando reportes:', error);
      Alert.alert('Error', 'No se pudieron cargar los datos. Revisá la conexión o los permisos de Firestore.');
    } finally {
      setCargando(false);
    }
  };

  // PASO A: limpieza de datos (solo completas, usuarios permitidos, sin repetidas)
  const limpieza = useMemo(() => {
    const permitidos = USUARIOS_REPORTE.map((x) => x.toLowerCase());
    let sinTerminar = 0;
    const porClave = {};

    todas.forEach((a) => {
      if (a.tipo !== 'web' && permitidos.length > 0 && !permitidos.includes(emails[a.userId])) return;
      if (a.estado !== 'completa') {
        sinTerminar++;
        return;
      }
      const fechaVisita = parsearFecha(a.fecha) || (a.creadoEn?.toDate ? a.creadoEn.toDate() : null);
      if (!fechaVisita) return;
      const item = {
        ...a,
        fechaVisita,
        momento: aMillis(a.actualizadoEn) || aMillis(a.creadoEn),
      };
      // Misma auditoría = mismo tipo + mismo lugar + misma fecha. Queda la última (la de hora más tardía).
      // En los informes web: el mismo informe descargado dos veces cuenta una sola vez.
      const clave = a.tipo === 'web'
        ? `web|${a.informeId || a.id}`
        : `${a.tipo}|${normalizar(a.obraNormalizada || a.obra)}|${formatearFecha(fechaVisita)}`;
      if (!porClave[clave] || item.momento > porClave[clave].momento) {
        porClave[clave] = item;
      }
    });

    const validas = Object.values(porClave);
    const completas = todas.filter((a) =>
      a.estado === 'completa' &&
      (a.tipo === 'web' || permitidos.length === 0 || permitidos.includes(emails[a.userId]))
    ).length;

    return { validas, sinTerminar, repetidas: completas - validas.length };
  }, [todas, emails]);

  // Nombre del auditor. Si una persona tiene dos cuentas con el mismo nombre, se cuentan juntas.
  const auditorDe = (a) => {
    if (a.tipo === 'web') return a.autorWeb;
    return nombres[a.userId] || (a.userId ? a.userId.substring(0, 8) : '-');
  };
  const empresaDe = (a) => (a.tipo === 'web' ? a.empresa : 'Internas (app)');

  // empresas presentes (para el filtro): las de los informes web + las internas
  const empresasDisponibles = useMemo(
    () => [...new Set(limpieza.validas.map(empresaDe))].sort(),
    [limpieza]
  );

  // auditores que aparecen en los datos válidos (para el filtro)
  const usuariosDisponibles = useMemo(
    () => [...new Set(limpieza.validas.map((a) => auditorDe(a)))].sort(),
    [limpieza, nombres]
  );

  // PASO B: filtros que elige el usuario
  const filtradas = useMemo(() => {
    let desde = null;
    let hasta = null;
    if (periodo === 'mes') {
      desde = new Date(mesActual.getFullYear(), mesActual.getMonth(), 1);
      hasta = new Date(mesActual.getFullYear(), mesActual.getMonth() + 1, 0, 23, 59, 59);
    } else if (periodo === 'rango') {
      desde = parsearFecha(desdeTxt);
      const h = parsearFecha(hastaTxt);
      hasta = h ? new Date(h.getFullYear(), h.getMonth(), h.getDate(), 23, 59, 59) : null;
    }
    return limpieza.validas
      .filter((a) => {
        if (filtroTipo !== 'todos' && a.tipo !== filtroTipo) return false;
        if (filtroUsuario !== 'todos' && auditorDe(a) !== filtroUsuario) return false;
        if (filtroEmpresa !== 'todas' && empresaDe(a) !== filtroEmpresa) return false;
        if (filtroInformeWeb !== 'todos' && (a.tipo !== 'web' || a.tipoInforme !== filtroInformeWeb)) return false;
        if (desde && a.fechaVisita < desde) return false;
        if (hasta && a.fechaVisita > hasta) return false;
        return true;
      })
      .sort((x, y) => y.fechaVisita - x.fechaVisita || y.momento - x.momento);
  }, [limpieza, periodo, mesActual, desdeTxt, hastaTxt, filtroTipo, filtroUsuario, filtroEmpresa, filtroInformeWeb, nombres]);

  // PASO C: cálculos para el dashboard
  const resumen = useMemo(() => {
    const porTipo = { hys: 0, hys351: 0, '5s': 0, fotografico: 0, web: 0 };
    const puntajesHyS = [];
    const puntaje351 = [];
    const puntajes5S = [];
    const hallazgosPorColor = { rojo: 0, naranja: 0, amarillo: 0, verde: 0 };
    let totalHallazgos = 0;
    const porMes = {};
    const porObra = {};
    const porUsuario = {};

    filtradas.forEach((a) => {
      if (porTipo[a.tipo] != null) porTipo[a.tipo]++;

      const km = claveMes(a.fechaVisita);
      if (!porMes[km]) porMes[km] = { hys: 0, hys351: 0, '5s': 0, fotografico: 0, web: 0 };
      if (porMes[km][a.tipo] != null) porMes[km][a.tipo]++;

      const ko = normalizar(a.obraNormalizada || a.obra) || 'sin dirección';
      if (!porObra[ko]) porObra[ko] = { obra: a.obra || 'Sin dirección', cantidad: 0, hys: [], h351: [], s5: [], hallazgos: 0 };
      porObra[ko].cantidad++;

      const aud = auditorDe(a);
      porUsuario[aud] = (porUsuario[aud] || 0) + 1;

      if (a.tipo === 'hys351' && typeof a.puntaje === 'number') {
        puntaje351.push(a.puntaje);
        porObra[ko].h351.push(a.puntaje);
      }
      if (a.tipo === 'hys' && typeof a.puntaje === 'number') {
        puntajesHyS.push(a.puntaje);
        porObra[ko].hys.push(a.puntaje);
      }
      if (a.tipo === '5s' && typeof a.puntaje === 'number') {
        puntajes5S.push(a.puntaje);
        porObra[ko].s5.push(a.puntaje);
      }
      if (a.tipo === 'fotografico' || a.tipo === 'web') {
        const lista = Array.isArray(a.hallazgos) ? a.hallazgos : [];
        const cant = lista.length || a.cantidadHallazgos || 0;
        totalHallazgos += cant;
        porObra[ko].hallazgos += cant;
        lista.forEach((h) => {
          if (hallazgosPorColor[h.color] != null) hallazgosPorColor[h.color]++;
        });
      }
    });

    const meses = Object.keys(porMes).sort().map((k) => ({
      clave: k,
      ...porMes[k],
      total: porMes[k].hys + porMes[k].hys351 + porMes[k]['5s'] + porMes[k].fotografico + porMes[k].web,
    }));

    const obras = Object.values(porObra)
      .map((o) => ({ ...o, promHyS: promedio(o.hys), prom351: promedio(o.h351), prom5S: promedio(o.s5) }))
      .sort((a, b) => b.cantidad - a.cantidad);

    return {
      porTipo,
      promHyS: promedio(puntajesHyS),
      prom351: promedio(puntaje351),
      prom5S: promedio(puntajes5S),
      hallazgosPorColor,
      totalHallazgos,
      meses,
      obras,
      porUsuario,
    };
  }, [filtradas, nombres]);

  // PASO D: falencias más frecuentes
  const falencias = useMemo(() => analizarFalencias(filtradas, 10), [filtradas]);

  // Cada vez que cambia la selección, ofrecer descargar el informe
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    setOfrecerPdf(true);
  }, [periodo, mesActual, desdeTxt, hastaTxt, filtroTipo, filtroUsuario, filtroEmpresa, filtroInformeWeb]);

  const descargarPdf = async () => {
    setGenerandoPdf(true);
    try {
      const nombreTipo = filtroTipo === 'todos' ? 'Todos' : TIPOS[filtroTipo].corto;
      const nombreAuditor = filtroUsuario === 'todos' ? 'Todos' : filtroUsuario;
      const detalle = filtradas.map((a) => ({
        ...a,
        fechaTexto: formatearFecha(a.fechaVisita),
        auditor: auditorDe(a) + (a.tipo === 'web' ? ` (${a.empresa})` : ''),
        tipoTexto: a.tipo === 'web' ? `Web ${NOMBRE_INFORME_WEB[a.tipoInforme] || ''}` : null,
        resultado: (a.tipo === 'fotografico' || a.tipo === 'web')
          ? `${(Array.isArray(a.hallazgos) ? a.hallazgos.length : 0) || a.cantidadHallazgos || 0} hallazgos`
          : typeof a.puntaje === 'number' ? `${a.puntaje}/100` : '-',
      }));
      await descargarInformePdf(
        {
          periodo: textoPeriodo(),
          filtros: {
            tipo: nombreTipo + (filtroInformeWeb !== 'todos' ? ` (${NOMBRE_INFORME_WEB[filtroInformeWeb]})` : ''),
            auditor: nombreAuditor,
            empresa: filtroEmpresa === 'todas' ? 'Todas' : filtroEmpresa,
          },
          emitidoPor: auth.currentUser?.email || '',
          totales: { total: filtradas.length },
          resumen: {
            ...resumen,
            meses: resumen.meses.map((m) => ({ ...m, nombre: nombreMes(m.clave) })),
          },
          falencias,
          auditorias: detalle,
          nombres,
          excluidas: { sinTerminar: limpieza.sinTerminar, repetidas: limpieza.repetidas },
          TIPOS,
          COLORES_HALLAZGO,
          COLORES_HALLAZGO_ORDEN: ['rojo', 'naranja', 'amarillo', 'verde'],
        },
        `Informe HyS - ${textoPeriodo()}`
      );
      setOfrecerPdf(false);
    } catch (error) {
      console.log('Error generando PDF:', error);
      Alert.alert('Error', 'No se pudo generar el PDF: ' + (error.message || error));
    } finally {
      setGenerandoPdf(false);
    }
  };

  const cambiarMes = (delta) => {
    setMesActual(new Date(mesActual.getFullYear(), mesActual.getMonth() + delta, 1));
  };

  const textoPeriodo = () => {
    if (periodo === 'todo') return 'Desde el principio';
    if (periodo === 'mes') return nombreMes(claveMes(mesActual));
    const d = parsearFecha(desdeTxt);
    const h = parsearFecha(hastaTxt);
    if (!d && !h) return 'Rango: escribí las fechas';
    return `${d ? formatearFecha(d) : 'inicio'} → ${h ? formatearFecha(h) : 'hoy'}`;
  };

  if (cargando) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator color="#fff" size="large" />
        <Text style={styles.cargandoTxt}>Cargando datos...</Text>
      </View>
    );
  }

  const maxMes = Math.max(1, ...resumen.meses.map((m) => m.total));
  const totalColores = Math.max(1, ...Object.values(resumen.hallazgosPorColor));

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 18, paddingBottom: 60 }}>
      <Text style={styles.titulo}>📊 Reportes</Text>
      <Text style={styles.sub}>{textoPeriodo()}</Text>

      {/* ---------- FILTROS ---------- */}
      <Text style={styles.filtroTitulo}>Período</Text>
      <View style={styles.filtrosRow}>
        {[
          { k: 'mes', t: 'Por mes' },
          { k: 'rango', t: 'Por fechas' },
          { k: 'todo', t: 'Desde el principio' },
        ].map((o) => (
          <Chip key={o.k} activo={periodo === o.k} texto={o.t} onPress={() => setPeriodo(o.k)} />
        ))}
      </View>

      {periodo === 'mes' && (
        <View style={styles.mesRow}>
          <TouchableOpacity style={styles.flecha} onPress={() => cambiarMes(-1)}>
            <Text style={styles.flechaTxt}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.mesTxt}>{nombreMes(claveMes(mesActual))}</Text>
          <TouchableOpacity style={styles.flecha} onPress={() => cambiarMes(1)}>
            <Text style={styles.flechaTxt}>▶</Text>
          </TouchableOpacity>
        </View>
      )}

      {periodo === 'rango' && (
        <View style={styles.rangoRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rangoLabel}>Desde</Text>
            <TextInput
              style={styles.input}
              placeholder="dd/mm/aaaa"
              placeholderTextColor="#7a99b8"
              value={desdeTxt}
              onChangeText={setDesdeTxt}
              keyboardType="numbers-and-punctuation"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rangoLabel}>Hasta</Text>
            <TextInput
              style={styles.input}
              placeholder="dd/mm/aaaa"
              placeholderTextColor="#7a99b8"
              value={hastaTxt}
              onChangeText={setHastaTxt}
              keyboardType="numbers-and-punctuation"
            />
          </View>
        </View>
      )}

      <Text style={styles.filtroTitulo}>Tipo</Text>
      <View style={styles.filtrosRow}>
        <Chip activo={filtroTipo === 'todos'} texto="Todos" onPress={() => setFiltroTipo('todos')} />
        {Object.keys(TIPOS).map((t) => (
          <Chip key={t} activo={filtroTipo === t} texto={TIPOS[t].label} onPress={() => setFiltroTipo(t)} />
        ))}
      </View>

      {limpieza.validas.some((a) => a.tipo === 'web') && (filtroTipo === 'todos' || filtroTipo === 'web') && (
        <>
          <Text style={styles.filtroTitulo}>Informe web</Text>
          <View style={styles.filtrosRow}>
            <Chip activo={filtroInformeWeb === 'todos'} texto="Todos" onPress={() => setFiltroInformeWeb('todos')} />
            <Chip activo={filtroInformeWeb === 'quincenal'} texto="📅 Quincenal" onPress={() => setFiltroInformeWeb('quincenal')} />
            <Chip activo={filtroInformeWeb === 'mensual'} texto="🗓️ Mensual" onPress={() => setFiltroInformeWeb('mensual')} />
            {['nueva5s_obra', 'nueva5s_panol', 'mant5s_obra', 'mant5s_panol'].map((t) => (
              <Chip key={t} activo={filtroInformeWeb === t} texto={`🧹 ${NOMBRE_INFORME_WEB[t]}`} onPress={() => setFiltroInformeWeb(t)} />
            ))}
          </View>
        </>
      )}

      {empresasDisponibles.length > 1 && (
        <>
          <Text style={styles.filtroTitulo}>Empresa</Text>
          <View style={styles.filtrosRow}>
            <Chip activo={filtroEmpresa === 'todas'} texto="Todas" onPress={() => setFiltroEmpresa('todas')} />
            {empresasDisponibles.map((e) => (
              <Chip key={e} activo={filtroEmpresa === e} texto={`🏢 ${e}`} onPress={() => setFiltroEmpresa(e)} />
            ))}
          </View>
        </>
      )}

      {usuariosDisponibles.length > 1 && (
        <>
          <Text style={styles.filtroTitulo}>Auditor</Text>
          <View style={styles.filtrosRow}>
            <Chip activo={filtroUsuario === 'todos'} texto="Todos" onPress={() => setFiltroUsuario('todos')} />
            {usuariosDisponibles.map((nombre) => (
              <Chip
                key={nombre}
                activo={filtroUsuario === nombre}
                texto={`👤 ${nombre}`}
                onPress={() => setFiltroUsuario(nombre)}
              />
            ))}
          </View>
        </>
      )}

      <TouchableOpacity style={styles.btnRecargar} onPress={cargar}>
        <Text style={styles.btnRecargarTxt}>🔄 Recargar datos</Text>
      </TouchableOpacity>

      {ofrecerPdf && (
        <View style={styles.oferta}>
          <Text style={styles.ofertaTxt}>¿Querés descargar este informe en PDF?{'\n'}
            <Text style={{ fontWeight: '700' }}>{textoPeriodo()}</Text>
          </Text>
          <View style={styles.ofertaBotones}>
            <TouchableOpacity style={styles.ofertaSi} onPress={descargarPdf} disabled={generandoPdf}>
              {generandoPdf
                ? <ActivityIndicator color="#1a3a5c" />
                : <Text style={styles.ofertaSiTxt}>📄 Sí, descargar</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.ofertaNo} onPress={() => setOfrecerPdf(false)}>
              <Text style={styles.ofertaNoTxt}>Ahora no</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {!ofrecerPdf && (
        <TouchableOpacity style={styles.btnPdf} onPress={descargarPdf} disabled={generandoPdf}>
          {generandoPdf
            ? <ActivityIndicator color="#1a3a5c" />
            : <Text style={styles.btnPdfTxt}>📄 Descargar informe PDF</Text>}
        </TouchableOpacity>
      )}

      <View style={styles.aviso}>
        <Text style={styles.avisoTxt}>
          Solo se cuentan auditorías terminadas. Si hay dos del mismo tipo, lugar y fecha, queda la última.
          {'\n'}Excluidas en total: {limpieza.sinTerminar} sin terminar · {limpieza.repetidas} repetidas.
        </Text>
      </View>

      {/* ---------- TARJETAS ---------- */}
      <View style={styles.cardsRow}>
        <Tarjeta numero={filtradas.length} texto="Auditorías" color="#B5D4F4" />
        <Tarjeta numero={resumen.porTipo.hys} texto="HyS 911" color={TIPOS.hys.color} />
        <Tarjeta numero={resumen.porTipo.hys351} texto="HyS 351" color={TIPOS.hys351.color} />
      </View>
      <View style={styles.cardsRow}>
        <Tarjeta numero={resumen.porTipo['5s']} texto="5S" color={TIPOS['5s'].color} />
        <Tarjeta numero={resumen.porTipo.fotografico} texto="Fotográficos" color={TIPOS.fotografico.color} />
        <Tarjeta numero={resumen.porTipo.web} texto="Informes web" color={TIPOS.web.color} />
      </View>
      <View style={styles.cardsRow}>
        <Tarjeta
          numero={resumen.promHyS != null ? `${resumen.promHyS}` : '-'}
          texto="Prom. HyS 911"
          color={colorPuntaje(resumen.promHyS)}
        />
        <Tarjeta
          numero={resumen.prom351 != null ? `${resumen.prom351}` : '-'}
          texto="Prom. HyS 351"
          color={colorPuntaje(resumen.prom351)}
        />
        <Tarjeta
          numero={resumen.prom5S != null ? `${resumen.prom5S}` : '-'}
          texto="Prom. 5S"
          color={colorPuntaje(resumen.prom5S)}
        />
      </View>

      {filtradas.length === 0 ? (
        <Text style={styles.vacio}>No hay auditorías terminadas en este período</Text>
      ) : (
        <>
          {/* ---------- GRÁFICO POR MES ---------- */}
          <Text style={styles.seccion}>Auditorías por mes</Text>
          <View style={styles.bloque}>
            <View style={styles.leyendaRow}>
              {Object.keys(TIPOS).map((t) => (
                <View key={t} style={styles.leyendaItem}>
                  <View style={[styles.leyendaColor, { backgroundColor: TIPOS[t].color }]} />
                  <Text style={styles.leyendaTxt}>{TIPOS[t].corto}</Text>
                </View>
              ))}
            </View>
            {resumen.meses.map((m) => (
              <View key={m.clave} style={styles.barraFila}>
                <Text style={styles.barraLabel}>{nombreMes(m.clave)}</Text>
                <View style={styles.barraFondo}>
                  {['hys', 'hys351', '5s', 'fotografico', 'web'].map((t) =>
                    m[t] > 0 ? (
                      <View
                        key={t}
                        style={{ width: `${(m[t] / maxMes) * 100}%`, backgroundColor: TIPOS[t].color, height: '100%' }}
                      />
                    ) : null
                  )}
                </View>
                <Text style={styles.barraNum}>{m.total}</Text>
              </View>
            ))}
          </View>

          {/* ---------- FALENCIAS ---------- */}
          {(falencias.hys.top.length > 0 || falencias.h351.top.length > 0 || falencias.web.top.length > 0 || falencias.s5.top.length > 0 || falencias.foto.top.length > 0) && (
            <Text style={styles.seccion}>🔎 Falencias más frecuentes</Text>
          )}
          {falencias.hys.top.length > 0 && (
            <BloqueFalencias
              titulo={`📋 HyS (${falencias.cantidades.hys} auditorías)`}
              datos={falencias.hys}
              color={TIPOS.hys.color}
              etiqueta="de las auditorías"
              extra={`Severidad: Leve ${falencias.hys.severidad.Leve} · Media ${falencias.hys.severidad.Media} · Grave ${falencias.hys.severidad.Grave}`}
            />
          )}
          {falencias.h351.top.length > 0 && (
            <BloqueFalencias
              titulo={`🏭 HyS 351/79 (${falencias.cantidades.h351} auditorías)`}
              datos={falencias.h351}
              color={TIPOS.hys351.color}
              etiqueta="de las auditorías"
              extra={`Severidad: Leve ${falencias.h351.severidad.Leve} · Media ${falencias.h351.severidad.Media} · Grave ${falencias.h351.severidad.Grave}`}
            />
          )}
          {falencias.s5.top.length > 0 && (
            <BloqueFalencias
              titulo={`🧹 5S (${falencias.cantidades.s5} auditorías)`}
              datos={falencias.s5}
              color={TIPOS['5s'].color}
              etiqueta="de las auditorías"
            />
          )}
          {falencias.foto.top.length > 0 && (
            <BloqueFalencias
              titulo={`📷 Hallazgos fotográficos (${falencias.cantidades.foto} informes)`}
              datos={falencias.foto}
              color={TIPOS.fotografico.color}
              etiqueta="de los informes"
            />
          )}

          {falencias.web.top.length > 0 && (
            <BloqueFalencias
              titulo={`🌐 Informes web (${falencias.cantidades.web} informes)`}
              datos={falencias.web}
              color={TIPOS.web.color}
              etiqueta="de los informes"
            />
          )}

          {/* ---------- HALLAZGOS ---------- */}
          {(resumen.porTipo.fotografico > 0 || resumen.porTipo.web > 0) && (
            <>
              <Text style={styles.seccion}>Hallazgos ({resumen.totalHallazgos})</Text>
              <View style={styles.bloque}>
                {Object.keys(COLORES_HALLAZGO).map((c) => (
                  <View key={c} style={styles.barraFila}>
                    <Text style={styles.barraLabel}>{COLORES_HALLAZGO[c].nombre}</Text>
                    <View style={styles.barraFondo}>
                      <View
                        style={{
                          width: `${(resumen.hallazgosPorColor[c] / totalColores) * 100}%`,
                          backgroundColor: COLORES_HALLAZGO[c].hex,
                          height: '100%',
                        }}
                      />
                    </View>
                    <Text style={styles.barraNum}>{resumen.hallazgosPorColor[c]}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* ---------- POR AUDITOR ---------- */}
          {Object.keys(resumen.porUsuario).length > 1 && (
            <>
              <Text style={styles.seccion}>Por auditor</Text>
              <View style={styles.bloque}>
                {Object.entries(resumen.porUsuario).map(([nombre, cant]) => (
                  <View key={nombre} style={styles.filaSimple}>
                    <Text style={styles.celdaTexto}>👤 {nombre}</Text>
                    <Text style={styles.celdaNum}>{cant}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* ---------- TABLA POR OBRA ---------- */}
          <Text style={styles.seccion}>Resumen por obra</Text>
          <ScrollView horizontal>
            <View style={styles.tabla}>
              <View style={[styles.tFila, styles.tCabecera]}>
                <Text style={[styles.tCelda, styles.tCab, { width: 170 }]}>Obra</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 60 }]}>Cant.</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 75 }]}>Prom HyS</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 75 }]}>Prom 351</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 70 }]}>Prom 5S</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 75 }]}>Hallazgos</Text>
              </View>
              {resumen.obras.map((o, i) => (
                <View key={o.obra + i} style={[styles.tFila, i % 2 === 1 && styles.tFilaPar]}>
                  <Text style={[styles.tCelda, { width: 170 }]} numberOfLines={2}>{o.obra}</Text>
                  <Text style={[styles.tCelda, { width: 60 }]}>{o.cantidad}</Text>
                  <Text style={[styles.tCelda, { width: 75, color: colorPuntaje(o.promHyS) }]}>
                    {o.promHyS != null ? o.promHyS : '-'}
                  </Text>
                  <Text style={[styles.tCelda, { width: 75, color: colorPuntaje(o.prom351) }]}>
                    {o.prom351 != null ? o.prom351 : '-'}
                  </Text>
                  <Text style={[styles.tCelda, { width: 70, color: colorPuntaje(o.prom5S) }]}>
                    {o.prom5S != null ? o.prom5S : '-'}
                  </Text>
                  <Text style={[styles.tCelda, { width: 75 }]}>{o.hallazgos || '-'}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          {/* ---------- TABLA DETALLE ---------- */}
          <Text style={styles.seccion}>Detalle de auditorías ({filtradas.length})</Text>
          <ScrollView horizontal>
            <View style={styles.tabla}>
              <View style={[styles.tFila, styles.tCabecera]}>
                <Text style={[styles.tCelda, styles.tCab, { width: 85 }]}>Fecha</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 55 }]}>Tipo</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 160 }]}>Obra</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 100 }]}>Auditor</Text>
                <Text style={[styles.tCelda, styles.tCab, { width: 75 }]}>Resultado</Text>
              </View>
              {filtradas.map((a, i) => {
                const esFoto = a.tipo === 'fotografico' || a.tipo === 'web';
                const resultado = esFoto
                  ? `${(Array.isArray(a.hallazgos) ? a.hallazgos.length : 0) || a.cantidadHallazgos || 0} hall.`
                  : typeof a.puntaje === 'number' ? `${a.puntaje}/100` : '-';
                return (
                  <View key={a.id} style={[styles.tFila, i % 2 === 1 && styles.tFilaPar]}>
                    <Text style={[styles.tCelda, { width: 85 }]}>{formatearFecha(a.fechaVisita)}</Text>
                    <Text style={[styles.tCelda, { width: 55, color: TIPOS[a.tipo]?.color || '#fff' }]}>
                      {a.tipo === 'web'
                        ? (CORTO_INFORME_WEB[a.tipoInforme] || 'Web')
                        : (TIPOS[a.tipo]?.corto || a.tipo)}
                    </Text>
                    <Text style={[styles.tCelda, { width: 160 }]} numberOfLines={2}>{a.obra || '-'}</Text>
                    <Text style={[styles.tCelda, { width: 100 }]} numberOfLines={1}>
                      {auditorDe(a)}
                    </Text>
                    <Text
                      style={[
                        styles.tCelda,
                        { width: 75 },
                        !esFoto && { color: colorPuntaje(a.puntaje) },
                      ]}
                    >
                      {resultado}
                    </Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </>
      )}
    </ScrollView>
  );
}

// ---------- componentes chicos ----------

function Chip({ activo, texto, onPress }) {
  return (
    <TouchableOpacity style={[styles.chip, activo && styles.chipActivo]} onPress={onPress}>
      <Text style={[styles.chipTxt, activo && styles.chipTxtActivo]}>{texto}</Text>
    </TouchableOpacity>
  );
}

function BloqueFalencias({ titulo, datos, color, etiqueta, extra }) {
  const [verTodos, setVerTodos] = useState(false);
  const lista = verTodos ? datos.top : datos.top.slice(0, 5);
  const maxCat = Math.max(1, ...datos.categorias.map((c) => c.veces));
  return (
    <View style={[styles.bloque, { marginBottom: 12 }]}>
      <Text style={styles.falTitulo}>{titulo}</Text>
      {extra ? <Text style={styles.falExtra}>{extra}</Text> : null}

      {datos.categorias.length > 0 && (
        <>
          <Text style={styles.falSub}>Por categoría</Text>
          {datos.categorias.map((c) => (
            <View key={c.nombre} style={styles.barraFila}>
              <Text style={styles.barraLabel} numberOfLines={2}>{c.nombre}</Text>
              <View style={styles.barraFondo}>
                <View style={{ width: `${(c.veces / maxCat) * 100}%`, backgroundColor: color, height: '100%' }} />
              </View>
              <Text style={styles.barraNum}>{c.veces}</Text>
            </View>
          ))}
        </>
      )}

      <Text style={styles.falSub}>Lo que más se repite</Text>
      {lista.map((x, i) => (
        <View key={x.id} style={styles.falItem}>
          <Text style={[styles.falNum, { color }]}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.falTexto}>{x.texto}</Text>
            <Text style={styles.falNorma}>
              {x.categoria}{x.normativa ? ` · ${x.normativa}` : ''}
            </Text>
            <Text style={styles.falVeces}>
              {x.veces} {x.veces === 1 ? 'vez' : 'veces'} · {x.porcentaje}% {etiqueta}
              {x.graves ? `  ·  🔴 ${x.graves} grave(s)` : ''}
            </Text>
          </View>
        </View>
      ))}
      {datos.top.length > 5 && (
        <TouchableOpacity onPress={() => setVerTodos(!verTodos)}>
          <Text style={styles.falVerMas}>{verTodos ? 'Ver menos' : `Ver los ${datos.top.length}`}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function Tarjeta({ numero, texto, color }) {
  return (
    <View style={[styles.tarjeta, { borderColor: color }]}>
      <Text style={[styles.tarjetaNum, { color }]}>{numero}</Text>
      <Text style={styles.tarjetaTxt}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a3a5c' },
  cargandoTxt: { color: '#B5D4F4', textAlign: 'center', marginTop: 10 },
  titulo: { color: '#fff', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  sub: { color: '#F4A836', fontSize: 14, textAlign: 'center', marginBottom: 16, fontWeight: '600' },

  filtroTitulo: { color: '#F4A836', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  filtrosRow: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  chip: {
    backgroundColor: '#ffffff14', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12,
    borderWidth: 1, borderColor: '#ffffff22',
  },
  chipActivo: { backgroundColor: '#F4A836', borderColor: '#F4A836' },
  chipTxt: { color: '#B5D4F4', fontSize: 13 },
  chipTxtActivo: { color: '#1a3a5c', fontWeight: '700' },

  mesRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14, gap: 16 },
  flecha: { backgroundColor: '#ffffff14', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  flechaTxt: { color: '#fff', fontSize: 16 },
  mesTxt: { color: '#fff', fontSize: 17, fontWeight: '700', minWidth: 110, textAlign: 'center' },

  rangoRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  rangoLabel: { color: '#B5D4F4', fontSize: 12, marginBottom: 4 },
  input: {
    backgroundColor: '#ffffff14', color: '#fff', borderRadius: 8, paddingHorizontal: 10,
    paddingVertical: 8, borderWidth: 1, borderColor: '#ffffff22',
  },

  btnRecargar: { alignSelf: 'flex-end', marginBottom: 10 },
  btnRecargarTxt: { color: '#B5D4F4', fontSize: 13 },

  aviso: { backgroundColor: '#ffffff0d', borderRadius: 8, padding: 10, marginBottom: 14 },

  oferta: {
    backgroundColor: '#F4A83622', borderColor: '#F4A836', borderWidth: 1,
    borderRadius: 10, padding: 12, marginBottom: 12,
  },
  ofertaTxt: { color: '#fff', fontSize: 14, marginBottom: 10, lineHeight: 20 },
  ofertaBotones: { flexDirection: 'row', gap: 10 },
  ofertaSi: { flex: 1, backgroundColor: '#F4A836', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  ofertaSiTxt: { color: '#1a3a5c', fontWeight: '700', fontSize: 14 },
  ofertaNo: { flex: 1, borderRadius: 8, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#ffffff44' },
  ofertaNoTxt: { color: '#B5D4F4', fontSize: 14 },
  btnPdf: {
    borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginBottom: 12,
    borderWidth: 1, borderColor: '#F4A836',
  },
  btnPdfTxt: { color: '#F4A836', fontSize: 15, fontWeight: '700' },

  falTitulo: { color: '#fff', fontSize: 15, fontWeight: '700', marginBottom: 4 },
  falExtra: { color: '#F4A836', fontSize: 12, marginBottom: 6 },
  falSub: { color: '#7a99b8', fontSize: 11, textTransform: 'uppercase', marginTop: 8, marginBottom: 6, fontWeight: '700' },
  falItem: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#ffffff10' },
  falNum: { fontSize: 16, fontWeight: '800', width: 22, textAlign: 'center' },
  falTexto: { color: '#fff', fontSize: 13, lineHeight: 18 },
  falNorma: { color: '#7a99b8', fontSize: 11, marginTop: 2 },
  falVeces: { color: '#F4A836', fontSize: 12, fontWeight: '700', marginTop: 3 },
  falVerMas: { color: '#B5D4F4', fontSize: 13, textAlign: 'center', marginTop: 8, textDecorationLine: 'underline' },
  avisoTxt: { color: '#7a99b8', fontSize: 11, lineHeight: 16 },

  cardsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  tarjeta: {
    flex: 1, backgroundColor: '#ffffff14', borderRadius: 10, paddingVertical: 10,
    alignItems: 'center', borderWidth: 1,
  },
  tarjetaNum: { fontSize: 22, fontWeight: '700' },
  tarjetaTxt: { color: '#B5D4F4', fontSize: 11, marginTop: 2 },

  vacio: { color: '#7a99b8', textAlign: 'center', marginTop: 30, fontSize: 14 },

  seccion: { color: '#fff', fontSize: 16, fontWeight: '700', marginTop: 20, marginBottom: 8 },
  bloque: { backgroundColor: '#ffffff0d', borderRadius: 10, padding: 12 },

  leyendaRow: { flexDirection: 'row', gap: 14, marginBottom: 10 },
  leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  leyendaColor: { width: 12, height: 12, borderRadius: 3 },
  leyendaTxt: { color: '#B5D4F4', fontSize: 12 },

  barraFila: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  barraLabel: { color: '#B5D4F4', fontSize: 12, width: 95 },
  barraFondo: {
    flex: 1, height: 16, backgroundColor: '#ffffff10', borderRadius: 4,
    flexDirection: 'row', overflow: 'hidden',
  },
  barraNum: { color: '#fff', fontSize: 13, fontWeight: '700', width: 32, textAlign: 'right' },

  filaSimple: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: '#ffffff10',
  },
  celdaTexto: { color: '#fff', fontSize: 14 },
  celdaNum: { color: '#F4A836', fontSize: 14, fontWeight: '700' },

  tabla: { borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#ffffff22' },
  tFila: { flexDirection: 'row', backgroundColor: '#ffffff08' },
  tFilaPar: { backgroundColor: '#ffffff14' },
  tCabecera: { backgroundColor: '#0f2840' },
  tCelda: { color: '#fff', fontSize: 12, paddingVertical: 8, paddingHorizontal: 6 },
  tCab: { color: '#F4A836', fontWeight: '700' },
});
