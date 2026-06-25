import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ScrollView, ActivityIndicator
} from 'react-native';
import * as Print from 'expo-print';
import * as MailComposer from 'expo-mail-composer';
import { checklistHyS } from '../data/checklistHyS';
import { useVisita } from '../context/VisitaContext';
import { auth } from '../config/firebase';

export default function AuditoriaHySScreen({ navigation }) {
  const visita = useVisita();
  const [etapa, setEtapa] = useState('datos'); // 'datos' o 'checklist'
  const [obra, setObra] = useState(visita.obra || '');
  const [fecha, setFecha] = useState(visita.fecha || '');

  useEffect(() => {
    if (visita.hayVisitaActiva) {
      setObra(visita.obra);
      setFecha(visita.fecha);
    }
  }, []);

  // estadoItems: { idDelItem: { cumple: true } } o { idDelItem: { cumple: false, descuento: -2|-6|-10 } }
  const [estadoItems, setEstadoItems] = useState({});

  const REFERENCIAS = {
    '-2': { nombre: 'Condición leve', hex: '#F4A836' },
    '-6': { nombre: 'Condición media', hex: '#FF8C42' },
    '-10': { nombre: 'Condición grave', hex: '#ff453a' },
  };

  const iniciarChecklist = () => {
    if (!obra || !fecha) {
      Alert.alert('Error', 'Completá obra y fecha antes de continuar');
      return;
    }
    if (!visita.hayVisitaActiva) {
      visita.iniciarVisita(obra, fecha);
    }
    const inicial = {};
    checklistHyS.forEach((cat) => {
      cat.items.forEach((item) => {
        inicial[item.id] = { cumple: true, descuento: 0 };
      });
    });
    setEstadoItems(inicial);
    setEtapa('checklist');
  };

  const toggleItem = (id) => {
    setEstadoItems((prev) => {
      const actual = prev[id];
      if (actual.cumple) {
        // Pasa a "no cumple", sin descuento elegido todavía
        return { ...prev, [id]: { cumple: false, descuento: null } };
      }
      // Si ya estaba en "no cumple", al tocar de nuevo vuelve a cumplir
      return { ...prev, [id]: { cumple: true, descuento: 0 } };
    });
  };

  const elegirDescuento = (id, descuento) => {
    setEstadoItems((prev) => ({ ...prev, [id]: { cumple: false, descuento } }));
  };

  const observaciones = [];
  checklistHyS.forEach((cat) => {
    cat.items.forEach((item) => {
      if (estadoItems[item.id] && estadoItems[item.id].cumple === false) {
        observaciones.push({ ...item, descuento: estadoItems[item.id].descuento });
      }
    });
  });

  const totalItems = checklistHyS.reduce((acc, c) => acc + c.items.length, 0);
  const totalNoCumple = observaciones.length;
  const sumaDescuentos = observaciones.reduce((acc, o) => acc + Math.abs(o.descuento || 0), 0);
  const puntaje = Math.max(0, 100 - sumaDescuentos);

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

    const filasCategorias = checklistHyS.map((cat) => `
      <h3 style="color:#1a3a5c; font-size:13px; text-transform:uppercase; border-bottom:1px solid #F4A836; padding-bottom:4px; margin-top:18px;">
        ${cat.categoria}
      </h3>
      <table style="width:100%; border-collapse:collapse; font-size:12px;">
        ${cat.items.map((item) => {
          const estado = estadoItems[item.id] || { cumple: true };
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
              <td style="font-size:22px; font-weight:bold; color:#1a3a5c;">AppHyS</td>
              <td style="text-align:right; font-size:14px; color:#1a3a5c;">
                AUDITORÍA DE HIGIENE Y SEGURIDAD<br/>
                Decreto 911/96 - Ley 19.587 - Res. 231/96
              </td>
            </tr>
          </table>

          <table style="width:100%; margin-bottom:16px; font-size:13px;">
            <tr>
              <td style="width:50%;"><strong>Obra:</strong> ${obra}</td>
              <td style="width:50%;"><strong>Fecha:</strong> ${fecha}</td>
            </tr>
          </table>

          <table style="width:100%; background:#F4A836; border-radius:8px; margin-bottom:20px;">
            <tr>
              <td style="padding:10px; text-align:center; font-weight:bold; color:#1a3a5c; font-size:15px;">
                Puntaje: ${puntaje} / 100 (${totalNoCumple} desvío(s) detectado(s))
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
              <td style="font-weight:bold; padding-right:10px;">REFERENCIAS:</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#F4A836; margin-right:4px;"></span> Condición leve (-2)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#FF8C42; margin-right:4px;"></span> Condición media (-6)</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#ff453a; margin-right:4px;"></span> Condición grave (-10)</td>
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
      await visita.registrarModuloCompletado('AuditoriaHyS', uri, `Puntaje ${puntaje}/100`);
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
        subject: `Auditoría HyS - ${obra} - ${fecha}`,
        body: `Se adjunta el informe de Auditoría de Higiene y Seguridad correspondiente a la obra ${obra}, fecha ${fecha}.\n\nPuntaje: ${puntaje}/100 (${totalNoCumple} desvío(s) detectado(s))`,
        attachments: [uri],
      });
      await visita.registrarModuloCompletado('AuditoriaHyS', uri, `Puntaje ${puntaje}/100`);
    } catch (error) {
      Alert.alert('Error', 'No se pudo generar o enviar el PDF');
    } finally {
      setGenerandoPdf(false);
    }
  };

  // -------- ETAPA 1: datos de obra --------
  if (etapa === 'datos') {
    return (
      <View style={styles.containerModulo}>
        <Text style={styles.tituloModulo}>📋 Auditoría HyS</Text>
        <Text style={styles.subModulo}>Decreto 911/96 - Ley 19.587 - Res. 231/96</Text>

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
          {totalItems} ítems en {checklistHyS.length} categorías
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

        <View style={styles.resumenBox}>
          <Text style={styles.resumenTexto}>
            Puntaje: {puntaje} / 100 ({totalNoCumple} desvío(s))
          </Text>
        </View>

        {checklistHyS.map((cat) => (
          <View key={cat.categoria} style={{ marginBottom: 18 }}>
            <Text style={styles.categoriaTitulo}>{cat.categoria}</Text>
            {cat.items.map((item) => {
              const estado = estadoItems[item.id] || { cumple: true };
              const ref = !estado.cumple && estado.descuento ? REFERENCIAS[String(estado.descuento)] : null;
              return (
                <View key={item.id}>
                  <TouchableOpacity
                    style={[
                      styles.itemCheck,
                      !estado.cumple && styles.itemCheckNo,
                      ref && { backgroundColor: ref.hex + '33', borderColor: ref.hex },
                    ]}
                    onPress={() => toggleItem(item.id)}
                  >
                    <Text style={styles.itemCheckBox}>{estado.cumple ? '✅' : '❌'}</Text>
                    <Text style={styles.itemCheckTexto}>
                      {item.id}. {item.texto}
                      {ref ? ` (${estado.descuento} pts)` : ''}
                    </Text>
                  </TouchableOpacity>

                  {!estado.cumple && (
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
          <Text style={styles.referenciasTitulo}>Referencias</Text>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#F4A836' }]} />
            <Text style={styles.referenciaTexto}>Condición leve (-2 pts)</Text>
          </View>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#FF8C42' }]} />
            <Text style={styles.referenciaTexto}>Condición media (-6 pts)</Text>
          </View>
          <View style={styles.referenciaItem}>
            <View style={[styles.referenciaColor, { backgroundColor: '#ff453a' }]} />
            <Text style={styles.referenciaTexto}>Condición grave (-10 pts)</Text>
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

  resumenBox: { backgroundColor: '#F4A836', borderRadius: 10, padding: 12, marginBottom: 16, marginTop: 4 },
  resumenTexto: { color: '#1a3a5c', fontWeight: '700', fontSize: 15, textAlign: 'center' },

  categoriaTitulo: {
    color: '#F4A836', fontWeight: '700', fontSize: 14,
    marginBottom: 8, marginTop: 4, textTransform: 'uppercase'
  },
  itemCheck: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#ffffff10',
    borderRadius: 8, padding: 10, marginBottom: 6
  },
  itemCheckNo: { backgroundColor: '#ff453a22', borderWidth: 1, borderColor: '#ff453a55' },
  itemCheckBox: { fontSize: 16, marginRight: 8 },
  itemCheckTexto: { color: '#fff', fontSize: 13, flex: 1, flexWrap: 'wrap' },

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