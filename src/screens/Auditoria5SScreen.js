import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ScrollView, ActivityIndicator
} from 'react-native';
import * as Print from 'expo-print';
import * as MailComposer from 'expo-mail-composer';
import { checklist5S } from '../data/checklist5S';
import { LOGO_TOSUD_BASE64 } from '../data/logoBase64';
import { useVisita } from '../context/VisitaContext';
import { auth } from '../config/firebase';
import {
  buscarAuditoriaEnProgreso,
  crearAuditoriaEnProgreso,
  actualizarProgreso5S,
  marcarAuditoriaCompleta,
  subirPdfYGuardarUrl,
  buscarUltimaAuditoriaCompletaPorObra,
} from '../utils/auditoriasFirestore';

function formatearFechaHoy() {
  const hoy = new Date();
  const dia = String(hoy.getDate()).padStart(2, '0');
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const anio = hoy.getFullYear();
  return `${dia}/${mes}/${anio}`;
}

export default function Auditoria5SScreen({ navigation }) {
  const visita = useVisita();
  const [etapa, setEtapa] = useState('datos');
  const [obra, setObra] = useState(visita.obra || '');
  const [fecha, setFecha] = useState(visita.fecha || formatearFechaHoy());
  const [auditoriaId, setAuditoriaId] = useState(null);
  const [cargandoInicio, setCargandoInicio] = useState(true);
  const timerGuardado = useRef(null);

  useEffect(() => {
    if (visita.hayVisitaActiva) {
      setObra(visita.obra);
      setFecha(visita.fecha);
    }
    revisarSiHayEnProgreso();
  }, []);

  const revisarSiHayEnProgreso = async () => {
    try {
      const encontrada = await buscarAuditoriaEnProgreso('5s');
      if (encontrada) {
        Alert.alert(
          'Auditoría sin terminar',
          `Tenés una auditoría 5S de "${encontrada.obra}" (${encontrada.fecha}) sin terminar. ¿Querés continuarla?`,
          [
            { text: 'Empezar nueva', style: 'cancel', onPress: () => setCargandoInicio(false) },
            { text: 'Continuar', onPress: () => continuarAuditoria(encontrada) },
          ]
        );
      } else {
        setCargandoInicio(false);
      }
    } catch (error) {
      console.log('Error buscando auditoría 5S en progreso:', error);
      setCargandoInicio(false);
    }
  };

  // Mezcla el estado guardado con la estructura ACTUAL de checklist5S.
  // Evita que queden ids "fantasma" (de una versión vieja del checklist)
  // colgando en el estado y contaminando el cálculo del puntaje.
  const mezclarConChecklistActual = (estadoGuardado) => {
    const base = {};
    checklist5S.forEach((cat) => {
      cat.subsecciones.forEach((sub) => {
        sub.items.forEach((item) => {
          base[item.id] = true;
        });
      });
    });
    if (!estadoGuardado) return base;
    const mezclado = { ...base };
    Object.keys(estadoGuardado).forEach((id) => {
      if (id in base) {
        // solo copiamos ids que existen en el checklist actual
        mezclado[id] = estadoGuardado[id];
      }
    });
    return mezclado;
  };

  const continuarAuditoria = (encontrada) => {
    setAuditoriaId(encontrada.id);
    setObra(encontrada.obra);
    setFecha(encontrada.fecha);
    setEstadoItems(mezclarConChecklistActual(encontrada.estadoItems));
    visita.iniciarVisita(encontrada.obra, encontrada.fecha);
    setEtapa('checklist');
    setCargandoInicio(false);
  };

  // estadoItems[id]: true (Sí) | false (No) | 'na' (No aplica)
  const [estadoItems, setEstadoItems] = useState({});
  const [generandoPdf, setGenerandoPdf] = useState(false);

  // Puntaje = 100 - 3 pts por cada "No", trabajando solo sobre lo que existe hoy en checklist5S.
  // Antes esto recorría Object.values(items) crudo, lo que permitía que ids viejos/fantasma
  // (de una versión anterior del checklist) restaran puntos sin aparecer como desvío visible.
  const calcularPuntaje = (items) => {
    let totalNoCumple = 0;
    checklist5S.forEach((cat) => {
      cat.subsecciones.forEach((sub) => {
        sub.items.forEach((item) => {
          if (items[item.id] === false) totalNoCumple++;
        });
      });
    });
    return Math.max(0, 100 - totalNoCumple * 3);
  };

  const programarGuardado = (nuevoEstado, nuevoPuntaje) => {
    if (!auditoriaId) return;
    if (timerGuardado.current) clearTimeout(timerGuardado.current);
    timerGuardado.current = setTimeout(() => {
      actualizarProgreso5S(auditoriaId, nuevoEstado, nuevoPuntaje).catch((error) => {
        console.log('Error guardando progreso 5S:', error);
      });
    }, 2000);
  };

  const iniciarChecklist = async () => {
    if (!obra || !fecha) {
      Alert.alert('Error', 'Completá obra y fecha antes de continuar');
      return;
    }
    if (!visita.hayVisitaActiva) {
      visita.iniciarVisita(obra, fecha);
    }

    try {
      const anterior = await buscarUltimaAuditoriaCompletaPorObra('5s', obra.trim());
      if (anterior) {
        Alert.alert(
          'Auditoría anterior encontrada',
          `Ya existe una auditoría 5S completa en "${obra}" (${anterior.fecha}). ¿Querés partir de esa como base?`,
          [
            { text: 'Empezar en blanco', style: 'cancel', onPress: () => arrancarChecklistNuevo() },
            { text: 'Partir de la anterior', onPress: () => arrancarChecklistDesdeAnterior(anterior) },
          ]
        );
        return;
      }
    } catch (error) {
      console.log('Error buscando auditoría 5S anterior por dirección:', error);
    }

    arrancarChecklistNuevo();
  };

  const arrancarChecklistNuevo = async () => {
    const inicial = mezclarConChecklistActual(null);
    setEstadoItems(inicial);

    try {
      const nuevoId = await crearAuditoriaEnProgreso('5s', obra, fecha);
      setAuditoriaId(nuevoId);
    } catch (error) {
      console.log('Error creando auditoría 5S en Firestore:', error);
    }

    setEtapa('checklist');
  };

  const arrancarChecklistDesdeAnterior = async (anterior) => {
    const mezclado = mezclarConChecklistActual(anterior.estadoItems);
    setEstadoItems(mezclado);

    try {
      const nuevoId = await crearAuditoriaEnProgreso('5s', obra, fecha);
      setAuditoriaId(nuevoId);
      await actualizarProgreso5S(nuevoId, mezclado, calcularPuntaje(mezclado));
    } catch (error) {
      console.log('Error creando auditoría 5S desde anterior:', error);
    }

    setEtapa('checklist');
  };

  const toggleItem = (id) => {
    setEstadoItems((prev) => {
      if (prev[id] === 'na') return prev; // si está en N/A, no se toca con el toggle normal
      const nuevo = { ...prev, [id]: !prev[id] };
      programarGuardado(nuevo, calcularPuntaje(nuevo));
      return nuevo;
    });
  };

  const toggleNA = (id) => {
    setEstadoItems((prev) => {
      const nuevo = { ...prev, [id]: prev[id] === 'na' ? true : 'na' };
      programarGuardado(nuevo, calcularPuntaje(nuevo));
      return nuevo;
    });
  };

  const observaciones = [];
  let totalNA = 0;
  checklist5S.forEach((cat) => {
    cat.subsecciones.forEach((sub) => {
      sub.items.forEach((item) => {
        if (estadoItems[item.id] === 'na') totalNA++;
        if (estadoItems[item.id] === false) {
          observaciones.push({ ...item, categoria: cat.categoria, sub: sub.nombre });
        }
      });
    });
  });

  const totalItems = checklist5S.reduce(
    (acc, c) => acc + c.subsecciones.reduce((a, s) => a + s.items.length, 0), 0
  );
  const totalNoCumple = observaciones.length;
  const puntaje = calcularPuntaje(estadoItems);

  const nivelCumplimiento = () => {
    if (puntaje < 50) return { texto: 'Bajo cumplimiento', color: '#E30613' };
    if (puntaje <= 90) return { texto: 'Regular cumplimiento', color: '#FF7A00' };
    return { texto: 'Excelente cumplimiento', color: '#00C853' };
  };

  const generarHtml = () => {
    const nivel = nivelCumplimiento();
    const filasObservaciones = observaciones.length === 0
      ? `<p style="color:#00C853; font-style:italic;">Al momento de la auditoría no se observa desvío relevante.</p>`
      : `
        <p style="margin-bottom:10px;"><strong>Al momento de la auditoría se recomienda mejorar la implementación de la metodología 5S en estos puntos:</strong></p>
        <ul style="padding-left:18px; margin:0;">
          ${observaciones.map((item) => `
            <li style="margin-bottom:12px;">
              ${item.texto}
              <br/><span style="color:#1a3a5c; font-style:italic; font-size:12px;">${item.categoria} · ${item.sub}</span>
            </li>
          `).join('')}
        </ul>
      `;

    const filasCategorias = checklist5S.map((cat) => `
      <h3 style="color:#1a3a5c; font-size:14px; border-bottom:1px solid #F4A836; padding-bottom:4px; margin-top:18px;">
        ${cat.categoria}
      </h3>
      ${cat.subsecciones.map((sub) => `
        <p style="color:#1a3a5c; font-size:12px; font-weight:bold; text-transform:uppercase; margin-bottom:4px;">${sub.nombre}</p>
        <table style="width:100%; border-collapse:collapse; font-size:12px; margin-bottom:10px;">
          ${sub.items.map((item) => {
            const estado = estadoItems[item.id];
            if (estado === 'na') {
              return `
                <tr style="background:#eeeeee;">
                  <td style="padding:4px; width:30px; text-align:center;">⚪</td>
                  <td style="padding:4px; color:#888;">${item.id}. ${item.texto} <strong>(N/A)</strong></td>
                </tr>
              `;
            }
            const cumple = estado;
            return `
              <tr style="background:${cumple ? '#ffffff' : '#ffe5e3'};">
                <td style="padding:4px; width:30px; text-align:center;">${cumple ? '✅' : '❌'}</td>
                <td style="padding:4px;">${item.id}. ${item.texto}</td>
              </tr>
            `;
          }).join('')}
        </table>
      `).join('')}
    `).join('');

    return `
      <html>
        <head><meta charset="utf-8" /></head>
        <body style="font-family: Arial, sans-serif; color:#222; padding:20px;">
          <table style="width:100%; border-bottom:3px solid #1a3a5c; margin-bottom:16px;">
            <tr>
              <td style="width:180px;"><img src="data:image/png;base64,${LOGO_TOSUD_BASE64}" style="max-width:160px; max-height:60px;" /></td>
              <td style="text-align:right; font-size:14px; color:#1a3a5c;">
                AUDITORÍA 5S<br/>
                Seiri · Seiton · Seiso · Seiketsu · Shitsuke
              </td>
            </tr>
          </table>
          <table style="width:100%; margin-bottom:16px; font-size:13px;">
            <tr>
              <td style="width:50%;"><strong>Obra:</strong> ${obra}</td>
              <td style="width:50%;"><strong>Fecha:</strong> ${fecha}</td>
            </tr>
          </table>
          <table style="width:100%; background:${nivel.color}; border-radius:8px; margin-bottom:20px;">
            <tr>
              <td style="padding:10px; text-align:center; font-weight:bold; color:#1a3a5c; font-size:15px;">
                Puntaje: ${puntaje} / 100 — ${nivel.texto} (${totalNoCumple} desvío(s), ${totalNA} N/A)
              </td>
            </tr>
          </table>
          ${filasCategorias}
          <div style="margin-top:24px; padding:16px; background:#f7f7f8; border-radius:10px; border:1px solid #e0e0e0;">
            <h3 style="color:#1a3a5c; margin-top:0; margin-bottom:12px; border-bottom:2px solid #1a3a5c; padding-bottom:6px;">Observaciones</h3>
            ${filasObservaciones}
          </div>

          <table style="width:100%; margin-top:24px; border-top:2px solid #1a3a5c; padding-top:10px; font-size:11px;">
            <tr>
              <td style="font-weight:bold; padding-right:10px;">REFERENCIAS:</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#E30613; margin-right:4px;"></span> Bajo cumplimiento (&lt;50 pts)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#FF7A00; margin-right:4px;"></span> Regular cumplimiento (50-90 pts)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#00C853; margin-right:4px;"></span> Excelente cumplimiento (&gt;90 pts)</td>
            </tr>
          </table>
        </body>
      </html>
    `;
  };

  const generarPdf = async () => {
    const html = generarHtml();
    const { uri } = await Print.printToFileAsync({ html });
    return uri;
  };

  const guardarYVolver = async () => {
    setGenerandoPdf(true);
    try {
      const uri = await generarPdf();
      if (auditoriaId) {
        await marcarAuditoriaCompleta(auditoriaId, puntaje);
        try {
          await subirPdfYGuardarUrl(auditoriaId, '5s', uri);
        } catch (error) {
          console.log('Error subiendo PDF a Storage:', error);
        }
      }
      await visita.registrarModuloCompletado('Auditoria5S', uri, `Puntaje ${puntaje}/100`);
      navigation.navigate('Dashboard');
    } catch (error) {
      Alert.alert('Error', 'No se pudo generar el PDF');
    } finally {
      setGenerandoPdf(false);
    }
  };

  const enviarSoloEste = async () => {
    setGenerandoPdf(true);
    try {
      const uri = await generarPdf();
      const disponible = await MailComposer.isAvailableAsync();
      if (!disponible) {
        Alert.alert('Sin app de mail', 'No se encontró una app de correo configurada en el celular.');
        setGenerandoPdf(false);
        return;
      }
      const email = auth.currentUser?.email || '';
      await MailComposer.composeAsync({
        recipients: [email],
        subject: `Auditoría 5S - ${obra} - ${fecha}`,
        body: `Se adjunta el informe de Auditoría 5S correspondiente a la obra ${obra}, fecha ${fecha}.\n\nPuntaje: ${puntaje}/100 (${totalNoCumple} desvío(s), ${totalNA} N/A)`,
        attachments: [uri],
      });
      if (auditoriaId) {
        await marcarAuditoriaCompleta(auditoriaId, puntaje);
        try {
          await subirPdfYGuardarUrl(auditoriaId, '5s', uri);
        } catch (error) {
          console.log('Error subiendo PDF a Storage:', error);
        }
      }
      await visita.registrarModuloCompletado('Auditoria5S', uri, `Puntaje ${puntaje}/100`);
    } catch (error) {
      Alert.alert('Error', 'No se pudo generar o enviar el PDF');
    } finally {
      setGenerandoPdf(false);
    }
  };

  if (cargandoInicio) {
    return (
      <View style={[styles.containerModulo, { justifyContent: 'center' }]}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  }

  if (etapa === 'datos') {
    return (
      <View style={styles.containerModulo}>
        <Text style={styles.tituloModulo}>🧹 Auditoría 5S</Text>
        <Text style={styles.subModulo}>Seiri · Seiton · Seiso · Seiketsu · Shitsuke</Text>
        <TextInput
          style={styles.inputModulo}
          placeholder="Obra (dirección)"
          placeholderTextColor="#7a99b8"
          value={obra}
          onChangeText={setObra}
        />
        <TextInput
          style={styles.inputModulo}
          placeholder="Fecha (ej: 21/06/2026)"
          placeholderTextColor="#7a99b8"
          value={fecha}
          onChangeText={setFecha}
        />
        <TouchableOpacity style={styles.btnModulo} onPress={iniciarChecklist}>
          <Text style={styles.btnTxt}>Comenzar checklist</Text>
        </TouchableOpacity>
        <Text style={styles.infoChecklist}>
          {totalItems} ítems · Pañol y Obra en general
        </Text>
      </View>
    );
  }

  const nivel = nivelCumplimiento();

  return (
    <View style={styles.containerModulo}>
      <ScrollView>
        <Text style={styles.tituloModulo}>🧹 {obra}</Text>
        <Text style={styles.subModulo}>{fecha}</Text>
        <View style={[styles.resumenBox, { backgroundColor: nivel.color }]}>
          <Text style={styles.resumenTexto}>Puntaje: {puntaje} / 100</Text>
          <Text style={styles.resumenNivel}>{nivel.texto} · {totalNoCumple} desvío(s) · {totalNA} N/A</Text>
        </View>
        {checklist5S.map((cat) => (
          <View key={cat.categoria} style={{ marginBottom: 18 }}>
            <Text style={styles.categoriaTitulo}>{cat.categoria}</Text>
            {cat.subsecciones.map((sub) => (
              <View key={sub.nombre} style={{ marginBottom: 10 }}>
                <Text style={styles.subTitulo}>{sub.nombre}</Text>
                {sub.items.map((item) => {
                  const estado = estadoItems[item.id];
                  const esNA = estado === 'na';
                  const cumple = estado;
                  return (
                    <View key={item.id} style={styles.filaItemConNA}>
                      <TouchableOpacity
                        style={[
                          styles.itemCheck,
                          !esNA && !cumple && styles.itemCheckNo,
                          esNA && styles.itemCheckNA,
                        ]}
                        onPress={() => toggleItem(item.id)}
                        disabled={esNA}
                      >
                        <Text style={styles.itemCheckBox}>{esNA ? '⚪' : (cumple ? '✅' : '❌')}</Text>
                        <Text style={[styles.itemCheckTexto, esNA && styles.itemCheckTextoNA]}>
                          {item.id}. {item.texto}
                          {!esNA && !cumple ? ' (-3 pts)' : ''}
                          {esNA ? ' (No aplica)' : ''}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.botonNA, esNA && styles.botonNAActivo]}
                        onPress={() => toggleNA(item.id)}
                      >
                        <Text style={[styles.botonNATexto, esNA && styles.botonNATextoActivo]}>N/A</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ))}
        <View style={styles.observacionesBox}>
          <Text style={styles.observacionesTitulo}>Observaciones</Text>
          {observaciones.length === 0 ? (
            <Text style={styles.observacionOk}>Al momento de la auditoría no se observa desvío relevante.</Text>
          ) : (
            <>
              <Text style={styles.observacionIntro}>Al momento de la auditoría se recomienda mejorar la implementación de la metodología 5S en estos puntos:</Text>
              {observaciones.map((item) => (
                <View key={item.id} style={styles.observacionItem}>
                  <Text style={styles.observacionTexto}>• {item.texto}</Text>
                  <Text style={styles.observacionNorma}>{item.categoria} · {item.sub}</Text>
                </View>
              ))}
            </>
          )}
        </View>
        <TouchableOpacity
          style={[styles.btnModulo, styles.btnPdf, { marginTop: 20 }]}
          onPress={guardarYVolver}
          disabled={generandoPdf}
        >
          {generandoPdf ? <ActivityIndicator color="#1a3a5c" /> : <Text style={styles.btnTxt}>✅ Guardar y continuar con otro módulo</Text>}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btnSecundario, { marginTop: 10 }]}
          onPress={enviarSoloEste}
          disabled={generandoPdf}
        >
          <Text style={styles.btnSecundarioTxt}>📧 Enviar solo este informe ahora</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btnModulo, { marginTop: 10, marginBottom: 40 }]}
          onPress={() => setEtapa('datos')}
        >
          <Text style={styles.btnTxt}>Nueva auditoría</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  containerModulo: { flex: 1, backgroundColor: '#1a3a5c', padding: 20 },
  tituloModulo: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 4, marginTop: 10 },
  subModulo: { color: '#B5D4F4', fontSize: 13, marginBottom: 16 },
  inputModulo: { backgroundColor: '#ffffff18', borderWidth: 1, borderColor: '#ffffff33', borderRadius: 10, padding: 14, color: '#fff', fontSize: 15, marginBottom: 12 },
  btnModulo: { backgroundColor: '#F4A836', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnPdf: { backgroundColor: '#4cd964' },
  btnSecundario: { backgroundColor: '#ffffff18', borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#ffffff33' },
  btnSecundarioTxt: { color: '#fff', fontWeight: '600', fontSize: 14 },
  btnTxt: { color: '#1a3a5c', fontWeight: '700', fontSize: 16 },
  infoChecklist: { color: '#7a99b8', fontSize: 12, textAlign: 'center', marginTop: 14 },
  resumenBox: { borderRadius: 10, padding: 12, marginBottom: 16, marginTop: 4 },
  resumenTexto: { color: '#1a3a5c', fontWeight: '700', fontSize: 17, textAlign: 'center' },
  resumenNivel: { color: '#1a3a5c', fontWeight: '600', fontSize: 13, textAlign: 'center', marginTop: 2 },
  categoriaTitulo: { color: '#F4A836', fontWeight: '700', fontSize: 15, marginBottom: 8, marginTop: 4 },
  subTitulo: { color: '#B5D4F4', fontWeight: '600', fontSize: 12, marginBottom: 6, textTransform: 'uppercase' },
  filaItemConNA: { flexDirection: 'row', alignItems: 'stretch', marginBottom: 6, gap: 6 },
  itemCheck: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#ffffff10', borderRadius: 8, padding: 10 },
  itemCheckNo: { backgroundColor: '#ff453a22', borderWidth: 1, borderColor: '#ff453a55' },
  itemCheckNA: { backgroundColor: '#ffffff08', opacity: 0.6 },
  itemCheckBox: { fontSize: 16, marginRight: 8 },
  itemCheckTexto: { color: '#fff', fontSize: 13, flex: 1, flexWrap: 'wrap' },
  itemCheckTextoNA: { color: '#9aa5b1', fontStyle: 'italic' },
  botonNA: {
    width: 42, borderRadius: 8, backgroundColor: '#ffffff10', borderWidth: 1, borderColor: '#ffffff33',
    justifyContent: 'center', alignItems: 'center'
  },
  botonNAActivo: { backgroundColor: '#ffffff', borderColor: '#ffffff' },
  botonNATexto: { color: '#B5D4F4', fontWeight: '700', fontSize: 11 },
  botonNATextoActivo: { color: '#1a3a5c' },
  observacionesBox: { backgroundColor: '#ffffff14', borderRadius: 10, padding: 14, marginTop: 10 },
  observacionesTitulo: { color: '#fff', fontWeight: '700', fontSize: 16, marginBottom: 10 },
  observacionOk: { color: '#9be89b', fontSize: 14, fontStyle: 'italic' },
  observacionIntro: { color: '#fff', fontSize: 13, marginBottom: 10, fontWeight: '600' },
  observacionItem: { marginBottom: 10, borderLeftWidth: 3, borderLeftColor: '#F4A836', paddingLeft: 10 },
  observacionTexto: { color: '#fff', fontSize: 13 },
  observacionNorma: { color: '#F4A836', fontSize: 12, marginTop: 2, fontStyle: 'italic' },
});