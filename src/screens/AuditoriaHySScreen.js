import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ScrollView, ActivityIndicator
} from 'react-native';
import * as Print from 'expo-print';
import * as MailComposer from 'expo-mail-composer';
import { checklistHyS } from '../data/checklistHyS';
import { checklistHyS351 } from '../data/checklistHyS351';

// La misma pantalla sirve para las dos auditorías HyS.
// Cuál se usa lo decide el parámetro "variante" que se pasa desde App.tsx.
const VARIANTES = {
  construccion: {
    tipo: 'hys',
    clave: 'AuditoriaHyS',
    checklist: checklistHyS,
    titulo: 'Auditoría HyS',
    norma: 'Decreto 911/96 - Ley 19.587 - Res. 231/96',
    tituloPdf: 'AUDITORÍA DE HIGIENE Y SEGURIDAD',
    lugar: 'obra',
  },
  industria: {
    tipo: 'hys351',
    clave: 'AuditoriaHyS351',
    checklist: checklistHyS351,
    titulo: 'Auditoría HyS - Dec. 351/79',
    norma: 'Decreto 351/79 - Ley 19.587 - Industria',
    tituloPdf: 'AUDITORÍA DE HIGIENE Y SEGURIDAD - INDUSTRIA',
    lugar: 'establecimiento',
  },
};
import { LOGO_TOSUD_BASE64 } from '../data/logoBase64';
import { useVisita } from '../context/VisitaContext';
import { auth } from '../config/firebase';
import {
  buscarAuditoriaEnProgreso,
  crearAuditoriaEnProgreso,
  actualizarProgresoAuditoria,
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

export default function AuditoriaHySScreen({ navigation, route }) {
  const config = VARIANTES[route?.params?.variante] || VARIANTES.construccion;
  const checklistActual = config.checklist;
  const visita = useVisita();
  const [etapa, setEtapa] = useState('datos'); // 'datos' o 'checklist'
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
      const encontrada = await buscarAuditoriaEnProgreso(config.tipo);
      if (encontrada) {
        Alert.alert(
          'Auditoría sin terminar',
          `Tenés una auditoría de "${encontrada.obra}" (${encontrada.fecha}) sin terminar. ¿Querés continuarla?`,
          [
            { text: 'Empezar nueva', style: 'cancel', onPress: () => setCargandoInicio(false) },
            { text: 'Continuar', onPress: () => continuarAuditoria(encontrada) },
          ]
        );
      } else {
        setCargandoInicio(false);
      }
    } catch (error) {
      console.log('Error buscando auditoría en progreso:', error);
      setCargandoInicio(false);
    }
  };

  // Mezcla el checklist guardado con la estructura ACTUAL de checklistActual.
  // Esto evita que queden ids "fantasma" (de una versión vieja del checklist)
  // colgando en el estado, y asegura que todo ítem nuevo arranque en cumple:true.
  const mezclarConChecklistActual = (checklistGuardado) => {
    const base = {};
    checklistActual.forEach((cat) => {
      cat.items.forEach((item) => {
        base[item.id] = { cumple: true, descuento: 0 };
      });
    });
    if (!checklistGuardado) return base;
    const mezclado = { ...base };
    Object.keys(checklistGuardado).forEach((id) => {
      if (base[id]) {
        // solo copiamos ids que existen en el checklist actual
        mezclado[id] = checklistGuardado[id];
      }
    });
    return mezclado;
  };

  const continuarAuditoria = (encontrada) => {
    setAuditoriaId(encontrada.id);
    setObra(encontrada.obra);
    setFecha(encontrada.fecha);
    setEstadoItems(mezclarConChecklistActual(encontrada.checklist));
    visita.iniciarVisita(encontrada.obra, encontrada.fecha);
    setEtapa('checklist');
    setCargandoInicio(false);
  };

  // estadoItems: { idDelItem: { cumple: true } } o { idDelItem: { cumple: false, descuento: -2|-6|-10 } } o { idDelItem: { na: true } }
  const [estadoItems, setEstadoItems] = useState({});

  const REFERENCIAS = {
    '-2': { nombre: 'Condición leve', hex: '#F5C518' },
    '-6': { nombre: 'Condición media', hex: '#FF7A00' },
    '-10': { nombre: 'Condición grave', hex: '#E30613' },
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
      const anterior = await buscarUltimaAuditoriaCompletaPorObra(config.tipo, obra.trim());
      if (anterior) {
        Alert.alert(
          'Auditoría anterior encontrada',
          `Ya existe una ${config.titulo} completa en "${obra}" (${anterior.fecha}). ¿Querés partir de esa como base?`,
          [
            { text: 'Empezar en blanco', style: 'cancel', onPress: () => arrancarChecklistNuevo() },
            { text: 'Partir de la anterior', onPress: () => arrancarChecklistDesdeAnterior(anterior) },
          ]
        );
        return;
      }
    } catch (error) {
      console.log('Error buscando auditoría anterior por dirección:', error);
    }

    arrancarChecklistNuevo();
  };

  const arrancarChecklistNuevo = async () => {
    const inicial = mezclarConChecklistActual(null);
    setEstadoItems(inicial);

    try {
      const nuevoId = await crearAuditoriaEnProgreso(config.tipo, obra, fecha);
      setAuditoriaId(nuevoId);
    } catch (error) {
      console.log('Error creando auditoría en Firestore:', error);
    }

    setEtapa('checklist');
  };

  const arrancarChecklistDesdeAnterior = async (anterior) => {
    const mezclado = mezclarConChecklistActual(anterior.checklist);
    setEstadoItems(mezclado);

    try {
      const nuevoId = await crearAuditoriaEnProgreso(config.tipo, obra, fecha);
      setAuditoriaId(nuevoId);
      await actualizarProgresoAuditoria(nuevoId, mezclado, calcularPuntaje(mezclado));
    } catch (error) {
      console.log('Error creando auditoría desde anterior:', error);
    }

    setEtapa('checklist');
  };

  // Guarda en Firestore 2 segundos después del último cambio (debounce)
  const programarGuardado = (nuevoEstadoItems, nuevoPuntaje) => {
    if (!auditoriaId) return;
    if (timerGuardado.current) clearTimeout(timerGuardado.current);
    timerGuardado.current = setTimeout(() => {
      actualizarProgresoAuditoria(auditoriaId, nuevoEstadoItems, nuevoPuntaje).catch((error) => {
        console.log('Error guardando progreso:', error);
      });
    }, 2000);
  };

  const toggleItem = (id) => {
    setEstadoItems((prev) => {
      const actual = prev[id] || { cumple: true, descuento: 0 };
      let nuevo;
      if (actual.cumple) {
        nuevo = { ...prev, [id]: { cumple: false, descuento: -2 } };
      } else {
        nuevo = { ...prev, [id]: { cumple: true, descuento: 0 } };
      }
      programarGuardado(nuevo, calcularPuntaje(nuevo));
      return nuevo;
    });
  };

  const toggleNA = (id) => {
    setEstadoItems((prev) => {
      const actual = prev[id];
      let nuevo;
      if (actual && actual.na) {
        nuevo = { ...prev, [id]: { cumple: true, descuento: 0 } };
      } else {
        nuevo = { ...prev, [id]: { na: true } };
      }
      programarGuardado(nuevo, calcularPuntaje(nuevo));
      return nuevo;
    });
  };

  const elegirDescuento = (id, descuento) => {
    setEstadoItems((prev) => {
      const nuevo = { ...prev, [id]: { cumple: false, descuento } };
      programarGuardado(nuevo, calcularPuntaje(nuevo));
      return nuevo;
    });
  };

  // Puntaje = 100 - suma de los puntos descontados por severidad (leve -2 / media -6 / grave -10).
  // Los N/A quedan totalmente afuera (no suman ni restan). No es un % de Sí/No: es una resta
  // directa desde 100, así un desvío grave pesa lo que realmente pesa.
  const calcularPuntaje = (items) => {
    let sumaDescuentos = 0;
    checklistActual.forEach((cat) => {
      cat.items.forEach((item) => {
        const it = items[item.id];
        if (!it || it.na) return;
        if (it.cumple === false) {
          sumaDescuentos += Math.abs(it.descuento || 2); // si por algún motivo no tiene severidad, cuenta como leve
        }
      });
    });
    return Math.max(0, 100 - sumaDescuentos);
  };

  const nivelCumplimiento = (pct) => {
    if (pct < 60) return { texto: 'Bajo cumplimiento', color: '#E30613' };
    if (pct <= 90) return { texto: 'Regular cumplimiento', color: '#FF7A00' };
    return { texto: 'Excelente cumplimiento', color: '#00C853' };
  };

  const observaciones = [];
  let totalNA = 0;
  checklistActual.forEach((cat) => {
    cat.items.forEach((item) => {
      const estado = estadoItems[item.id];
      if (estado && estado.na) totalNA++;
      if (estado && estado.cumple === false) {
        observaciones.push({ ...item, descuento: estado.descuento });
      }
    });
  });

  const totalItems = checklistActual.reduce((acc, c) => acc + c.items.length, 0);
  const totalNoCumple = observaciones.length;
  const puntaje = calcularPuntaje(estadoItems);
  const nivel = nivelCumplimiento(puntaje);

  const [generandoPdf, setGenerandoPdf] = useState(false);

  const generarHtml = () => {
    const filasObservaciones = observaciones.length === 0
      ? `<p style="color:#2e7d32; font-style:italic;">Al momento de la auditoría no se observa desvío relevante.</p>`
      : `
        <p><strong>Al momento de la auditoría se recomienda mejorar y trabajar sobre los siguientes puntos:</strong></p>
        <ul>
          ${observaciones.map((item) => {
            const ref = REFERENCIAS[String(item.descuento)] || REFERENCIAS['-2'];
            return `
            <li style="margin-bottom:10px;">
              <span style="display:inline-block; width:10px; height:10px; background:${ref.hex}; border-radius:50%; margin-right:6px;"></span>
              ${item.texto} <strong>(${item.descuento} pts)</strong>
              <br/><span style="color:#1a3a5c; font-style:italic; font-size:12px;">${item.normativa}</span>
            </li>
          `;
          }).join('')}
        </ul>
      `;

    const filasCategorias = checklistActual.map((cat) => `
      <h3 style="color:#1a3a5c; font-size:13px; text-transform:uppercase; border-bottom:1px solid #F4A836; padding-bottom:4px; margin-top:18px;">
        ${cat.categoria}
      </h3>
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        ${cat.items.map((item) => {
          const estado = estadoItems[item.id] || { cumple: true };
          if (estado.na) {
            return `
              <tr style="background:#eeeeee;">
                <td style="padding:4px; width:30px; text-align:center;">⚪</td>
                <td style="padding:4px; color:#888;">${item.id}. ${item.texto} <strong>(N/A)</strong></td>
              </tr>
            `;
          }
          const ref = !estado.cumple ? (REFERENCIAS[String(estado.descuento)] || REFERENCIAS['-2']) : null;
          const fondo = estado.cumple ? '#ffffff' : (ref.hex + '33');
          return `
            <tr style="background:${fondo};">
              <td style="padding:4px; width:30px; text-align:center;">${estado.cumple ? '✅' : '❌'}</td>
              <td style="padding:4px;">${item.id}. ${item.texto}${!estado.cumple ? ` <strong>(${estado.descuento} pts)</strong>` : ''}</td>
            </tr>
          `;
        }).join('')}
      </table>
    `).join('');

    return `
      <html>
        <head><meta charset="utf-8" /></head>
        <body style="font-family: Arial, sans-serif; color:#222; padding:20px;">
          <table style="width:100%; border-bottom:3px solid #1a3a5c; margin-bottom:16px;">
            <tr>
              <td style="width:180px;"><img src="data:image/png;base64,${LOGO_TOSUD_BASE64}" style="max-width:160px; max-height:60px;" /></td>
              <td style="text-align:right; font-size:14px; color:#1a3a5c;">
                ${config.tituloPdf}<br/>
                ${config.norma}
              </td>
            </tr>
          </table>

          <table style="width:100%; margin-bottom:16px; font-size:13px;">
            <tr>
              <td style="width:50%;"><strong>${config.lugar === 'obra' ? 'Obra' : 'Establecimiento'}:</strong> ${obra}</td>
              <td style="width:50%;"><strong>Fecha:</strong> ${fecha}</td>
            </tr>
          </table>

          <table style="width:100%; background:${nivel.color}; border-radius:8px; margin-bottom:20px;">
            <tr>
              <td style="padding:10px; text-align:center; font-weight:bold; color:#1a3a5c; font-size:15px;">
                % de Cumplimiento: ${puntaje}% — ${nivel.texto} (${totalNoCumple} desvío(s), ${totalNA} N/A)
              </td>
            </tr>
          </table>

          ${filasCategorias}

          <div style="margin-top:24px; padding:14px; background:#f5f5f5; border-radius:8px;">
            <h3 style="color:#1a3a5c; margin-top:0;">Observaciones</h3>
            ${filasObservaciones}
          </div>

          <table style="width:100%; margin-top:24px; border-top:2px solid #1a3a5c; padding-top:10px; font-size:11px;">
            <tr>
              <td style="font-weight:bold; padding-right:10px;">GRAVEDAD:</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#F5C518; margin-right:4px;"></span> Condición leve (-2)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#FF7A00; margin-right:4px;"></span> Condición media (-6)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#E30613; margin-right:4px;"></span> Condición grave (-10)</td>
            </tr>
          </table>
          <table style="width:100%; margin-top:10px; font-size:11px;">
            <tr>
              <td style="font-weight:bold; padding-right:10px;">% CUMPLIMIENTO:</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#E30613; margin-right:4px;"></span> Bajo (&lt;60%)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#FF7A00; margin-right:4px;"></span> Regular (60-90%)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#00C853; margin-right:4px;"></span> Excelente (&gt;90%)</td>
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
          await subirPdfYGuardarUrl(auditoriaId, config.tipo, uri);
        } catch (error) {
          console.log('Error subiendo PDF a Storage:', error);
        }
      }
      await visita.registrarModuloCompletado(config.clave, uri, `${puntaje}% cumplimiento`);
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
        subject: `${config.titulo} - ${obra} - ${fecha}`,
        body: `Se adjunta el informe de ${config.titulo} correspondiente a ${config.lugar === 'obra' ? 'la obra' : 'el establecimiento'} ${obra}, fecha ${fecha}.\n\n% de Cumplimiento: ${puntaje}% (${totalNoCumple} desvío(s) detectado(s), ${totalNA} N/A)`,
        attachments: [uri],
      });
      if (auditoriaId) {
        await marcarAuditoriaCompleta(auditoriaId, puntaje);
        try {
          await subirPdfYGuardarUrl(auditoriaId, config.tipo, uri);
        } catch (error) {
          console.log('Error subiendo PDF a Storage:', error);
        }
      }
      await visita.registrarModuloCompletado(config.clave, uri, `${puntaje}% cumplimiento`);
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

  // -------- ETAPA 1: datos de obra --------
  if (etapa === 'datos') {
    return (
      <View style={styles.containerModulo}>
        <Text style={styles.tituloModulo}>{config.tipo === 'hys351' ? '🏭' : '📋'} {config.titulo}</Text>
        <Text style={styles.subModulo}>{config.norma}</Text>

        <TextInput
          style={styles.inputModulo}
          placeholder={config.lugar === 'obra' ? 'Obra (dirección)' : 'Establecimiento (dirección)'}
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
          {totalItems} ítems en {checklistActual.length} categorías
        </Text>
      </View>
    );
  }

  // -------- ETAPA 2: checklist completo --------
  return (
    <View style={styles.containerModulo}>
      <ScrollView>
        <Text style={styles.tituloModulo}>📋 {obra}</Text>
        <Text style={styles.subModulo}>{fecha}</Text>

        <View style={[styles.resumenBox, { backgroundColor: nivel.color }]}>
          <Text style={styles.resumenTexto}>
            % Cumplimiento: {puntaje}%
          </Text>
          <Text style={styles.resumenNivel}>
            {nivel.texto} · {totalNoCumple} desvío(s) · {totalNA} N/A
          </Text>
        </View>

        {checklistActual.map((cat) => (
          <View key={cat.categoria} style={{ marginBottom: 18 }}>
            <Text style={styles.categoriaTitulo}>{cat.categoria}</Text>
            {cat.items.map((item) => {
              const estado = estadoItems[item.id] || { cumple: true };
              const esNA = !!estado.na;
              const ref = !esNA && !estado.cumple && estado.descuento ? REFERENCIAS[String(estado.descuento)] : null;
              return (
                <View key={item.id}>
                  <View style={styles.filaItemConNA}>
                    <TouchableOpacity
                      style={[
                        styles.itemCheck,
                        !esNA && !estado.cumple && styles.itemCheckNo,
                        esNA && styles.itemCheckNA,
                        ref && { backgroundColor: ref.hex + '33', borderColor: ref.hex },
                      ]}
                      onPress={() => !esNA && toggleItem(item.id)}
                      disabled={esNA}
                    >
                      <Text style={styles.itemCheckBox}>{esNA ? '⚪' : (estado.cumple ? '✅' : '❌')}</Text>
                      <Text style={[styles.itemCheckTexto, esNA && styles.itemCheckTextoNA]}>
                        {item.id}. {item.texto}
                        {ref ? ` (${estado.descuento} pts)` : ''}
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

                  {!esNA && !estado.cumple && (
                    <View style={styles.descuentosRow}>
                      {[-2, -6, -10].map((valor) => {
                        const refBtn = REFERENCIAS[String(valor)];
                        const activo = estado.descuento === valor;
                        return (
                          <TouchableOpacity
                            key={valor}
                            style={[
                              styles.botonDescuento,
                              { backgroundColor: refBtn.hex },
                              activo && styles.botonDescuentoActivo,
                            ]}
                            onPress={() => elegirDescuento(item.id, valor)}
                          >
                            <Text style={styles.botonDescuentoTexto}>{valor} pts</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}

        <View style={styles.observacionesBox}>
          <Text style={styles.observacionesTitulo}>Observaciones</Text>
          {observaciones.length === 0 ? (
            <Text style={styles.observacionOk}>
              Al momento de la auditoría no se observa desvío relevante.
            </Text>
          ) : (
            <>
              <Text style={styles.observacionIntro}>
                Al momento de la auditoría se recomienda mejorar y trabajar sobre los siguientes puntos:
              </Text>
              {observaciones.map((item) => {
                const ref = REFERENCIAS[String(item.descuento)] || REFERENCIAS['-2'];
                return (
                  <View key={item.id} style={[styles.observacionItem, { borderLeftColor: ref.hex }]}>
                    <Text style={styles.observacionTexto}>
                      • {item.texto} <Text style={{ color: ref.hex, fontWeight: '700' }}>({item.descuento} pts)</Text>
                    </Text>
                    <Text style={styles.observacionNorma}>{item.normativa}</Text>
                  </View>
                );
              })}
            </>
          )}
        </View>

        <View style={styles.referenciasBox}>
          <Text style={styles.referenciasTitulo}>Referencias - Gravedad</Text>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#F5C518' }]} />
            <Text style={styles.referenciaTexto}>Condición leve (-2 pts)</Text>
          </View>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#FF7A00' }]} />
            <Text style={styles.referenciaTexto}>Condición media (-6 pts)</Text>
          </View>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#E30613' }]} />
            <Text style={styles.referenciaTexto}>Condición grave (-10 pts)</Text>
          </View>
          <Text style={[styles.referenciasTitulo, { marginTop: 12 }]}>Referencias - % Cumplimiento</Text>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#E30613' }]} />
            <Text style={styles.referenciaTexto}>Bajo cumplimiento (&lt;60%)</Text>
          </View>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#FF7A00' }]} />
            <Text style={styles.referenciaTexto}>Regular cumplimiento (60-90%)</Text>
          </View>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#00C853' }]} />
            <Text style={styles.referenciaTexto}>Excelente cumplimiento (&gt;90%)</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.btnModulo, styles.btnPdf, { marginTop: 20 }]}
          onPress={guardarYVolver}
          disabled={generandoPdf}
        >
          {generandoPdf
            ? <ActivityIndicator color="#1a3a5c" />
            : <Text style={styles.btnTxt}>✅ Guardar y continuar con otro módulo</Text>
          }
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
          onPress={() => {
            setEtapa('datos');
            setObra('');
            setFecha(formatearFechaHoy());
            setAuditoriaId(null);
            setEstadoItems({});
          }}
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
  inputModulo: {
    backgroundColor: '#ffffff18', borderWidth: 1, borderColor: '#ffffff33',
    borderRadius: 10, padding: 14, color: '#fff', fontSize: 15, marginBottom: 12
  },
  btnModulo: { backgroundColor: '#F4A836', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnPdf: { backgroundColor: '#4cd964' },
  btnSecundario: { backgroundColor: '#ffffff18', borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#ffffff33' },
  btnSecundarioTxt: { color: '#fff', fontWeight: '600', fontSize: 14 },
  btnTxt: { color: '#1a3a5c', fontWeight: '700', fontSize: 16 },
  infoChecklist: { color: '#7a99b8', fontSize: 12, textAlign: 'center', marginTop: 14 },

  resumenBox: { borderRadius: 10, padding: 12, marginBottom: 16, marginTop: 4 },
  resumenTexto: { color: '#1a3a5c', fontWeight: '700', fontSize: 15, textAlign: 'center' },
  resumenNivel: { color: '#1a3a5c', fontWeight: '600', fontSize: 13, textAlign: 'center', marginTop: 2 },

  categoriaTitulo: {
    color: '#F4A836', fontWeight: '700', fontSize: 14,
    marginBottom: 8, marginTop: 4, textTransform: 'uppercase'
  },
  filaItemConNA: { flexDirection: 'row', alignItems: 'stretch', marginBottom: 6, gap: 6 },
  itemCheck: {
    flex: 1, flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#ffffff10',
    borderRadius: 8, padding: 10
  },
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

  descuentosRow: { flexDirection: 'row', gap: 6, marginTop: -2, marginBottom: 8, paddingLeft: 10 },
  botonDescuento: { flex: 1, borderRadius: 6, paddingVertical: 8, alignItems: 'center', opacity: 0.55 },
  botonDescuentoActivo: { opacity: 1, borderWidth: 2, borderColor: '#fff' },
  botonDescuentoTexto: { color: '#1a3a5c', fontWeight: '700', fontSize: 11 },

  referenciasBox: { backgroundColor: '#ffffff14', borderRadius: 10, padding: 14, marginTop: 14, marginBottom: 10 },
  referenciasTitulo: { color: '#fff', fontWeight: '700', fontSize: 14, marginBottom: 8 },
  referenciaItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  referenciaColor: { width: 14, height: 14, borderRadius: 3, marginRight: 8 },
  referenciaTexto: { color: '#B5D4F4', fontSize: 12 },
});