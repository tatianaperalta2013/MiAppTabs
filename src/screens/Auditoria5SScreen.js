import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ScrollView, ActivityIndicator
} from 'react-native';
import * as Print from 'expo-print';
import * as MailComposer from 'expo-mail-composer';
import { checklist5S } from '../data/checklist5S';
import { useVisita } from '../context/VisitaContext';
import { auth } from '../config/firebase';

export default function Auditoria5SScreen({ navigation }) {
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

  // estadoItems: { idDelItem: true/false } -> true = cumple, false = no cumple
  const [estadoItems, setEstadoItems] = useState({});
  const [generandoPdf, setGenerandoPdf] = useState(false);

  const iniciarChecklist = () => {
    if (!obra || !fecha) {
      Alert.alert('Error', 'Completá obra y fecha antes de continuar');
      return;
    }
    if (!visita.hayVisitaActiva) {
      visita.iniciarVisita(obra, fecha);
    }
    const inicial = {};
    checklist5S.forEach((cat) => {
      cat.subsecciones.forEach((sub) => {
        sub.items.forEach((item) => {
          inicial[item.id] = true;
        });
      });
    });
    setEstadoItems(inicial);
    setEtapa('checklist');
  };

  const toggleItem = (id) => {
    setEstadoItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const observaciones = [];
  checklist5S.forEach((cat) => {
    cat.subsecciones.forEach((sub) => {
      sub.items.forEach((item) => {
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
  const puntaje = Math.max(0, 100 - (totalNoCumple * 3)); // -3 puntos por cada ítem que no cumple

  const nivelCumplimiento = () => {
    if (puntaje < 50) return { texto: 'Bajo cumplimiento', color: '#ff453a' };
    if (puntaje <= 90) return { texto: 'Regular cumplimiento', color: '#F4A836' };
    return { texto: 'Excelente cumplimiento', color: '#4cd964' };
  };

  const generarHtml = () => {
    const nivel = nivelCumplimiento();
    const filasObservaciones = observaciones.length === 0
      ? `<p style="color:#2e7d32; font-style:italic;">Al momento de la auditoría no se observa desvío relevante.</p>`
      : `
        <p><strong>Al momento de la auditoría se recomienda mejorar y trabajar sobre los siguientes puntos:</strong></p>
        <ul>
          ${observaciones.map((item) => `
            <li style="margin-bottom:10px;">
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
            const cumple = estadoItems[item.id];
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
              <td style="font-size:22px; font-weight:bold; color:#1a3a5c;">AppHyS</td>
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
                Puntaje: ${puntaje} / 100 — ${nivel.texto} (${totalNoCumple} desvío(s), -3 pts c/u)
              </td>
            </tr>
          </table>

          ${filasCategorias}

          <div style="margin-top:24px; padding:14px; background:#f5f5f5; border-radius:8px;">
            <h3 style="color:#1a3a5c; margin-top:0;">Observaciones</h3>
            ${filasObservaciones}
          </div>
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
        body: `Se adjunta el informe de Auditoría 5S correspondiente a la obra ${obra}, fecha ${fecha}.\n\nPuntaje: ${puntaje}/100 (${totalNoCumple} desvío(s), -3 pts c/u)`,
        attachments: [uri],
      });
      await visita.registrarModuloCompletado('Auditoria5S', uri, `Puntaje ${puntaje}/100`);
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

  // -------- ETAPA 2: checklist completo --------
  const nivel = nivelCumplimiento();

  return (
    <View style={styles.containerModulo}>
      <ScrollView>
        <Text style={styles.tituloModulo}>🧹 {obra}</Text>
        <Text style={styles.subModulo}>{fecha}</Text>

        <View style={[styles.resumenBox, { backgroundColor: nivel.color }]}>
          <Text style={styles.resumenTexto}>
            Puntaje: {puntaje} / 100
          </Text>
          <Text style={styles.resumenNivel}>{nivel.texto} · {totalNoCumple} desvío(s)</Text>
        </View>

        {checklist5S.map((cat) => (
          <View key={cat.categoria} style={{ marginBottom: 18 }}>
            <Text style={styles.categoriaTitulo}>{cat.categoria}</Text>
            {cat.subsecciones.map((sub) => (
              <View key={sub.nombre} style={{ marginBottom: 10 }}>
                <Text style={styles.subTitulo}>{sub.nombre}</Text>
                {sub.items.map((item) => {
                  const cumple = estadoItems[item.id];
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.itemCheck, !cumple && styles.itemCheckNo]}
                      onPress={() => toggleItem(item.id)}
                    >
                      <Text style={styles.itemCheckBox}>{cumple ? '✅' : '❌'}</Text>
                      <Text style={styles.itemCheckTexto}>
                        {item.id}. {item.texto}{!cumple ? ' (-3 pts)' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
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

  resumenBox: { borderRadius: 10, padding: 12, marginBottom: 16, marginTop: 4 },
  resumenTexto: { color: '#1a3a5c', fontWeight: '700', fontSize: 17, textAlign: 'center' },
  resumenNivel: { color: '#1a3a5c', fontWeight: '600', fontSize: 13, textAlign: 'center', marginTop: 2 },

  categoriaTitulo: {
    color: '#F4A836', fontWeight: '700', fontSize: 15,
    marginBottom: 8, marginTop: 4
  },
  subTitulo: {
    color: '#B5D4F4', fontWeight: '600', fontSize: 12,
    marginBottom: 6, textTransform: 'uppercase'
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
});