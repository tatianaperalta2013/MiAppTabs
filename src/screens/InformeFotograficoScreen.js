import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, FlatList, Image, Modal, ScrollView, ActivityIndicator,
  KeyboardAvoidingView, Platform
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import BotonIA from '../components/BotonIA';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as MailComposer from 'expo-mail-composer';
import * as FileSystem from 'expo-file-system/legacy';
import { checklistHyS } from '../data/checklistHyS';
import { LOGO_TOSUD_BASE64 } from '../data/logoBase64';
import { useVisita } from '../context/VisitaContext';
import { auth } from '../config/firebase';
import {
  buscarAuditoriaEnProgreso,
  crearAuditoriaEnProgreso,
  actualizarProgresoFotografico,
  marcarFotograficoCompleto,
  subirPdfYGuardarUrl,
} from '../utils/auditoriasFirestore';

// Aplanamos los 252 ítems de HyS en una sola lista, para buscar por palabra sin pasar por categorías
const bancoDeRiesgos = [];
checklistHyS.forEach((cat) => {
  cat.items.forEach((item) => {
    bancoDeRiesgos.push({ ...item, categoria: cat.categoria });
  });
});

// Observación positiva prearmada, buscable por "orden", "limpieza", "señalización", "epp", etc.
bancoDeRiesgos.push({
  id: 'obs-orden-limpieza-epp',
  texto: 'Se observa un adecuado nivel de orden y limpieza en obra en general. Se destacan los caminos de circulación y la señalización de obra. Asimismo, se observa el uso adecuado de los EPP por parte del personal.',
  normativa: 'Observación general',
  categoria: 'Orden y limpieza',
});

// Orden de gravedad: Segura (verde) -> Condición insegura (amarillo intenso) -> Condición insegura reiterada (naranja) -> Grave (rojo)
const COLORES = {
  verde: { nombre: 'Condición segura', hex: '#00C853' },
  amarillo: { nombre: 'Condición insegura', hex: '#FFD600' },
  naranja: { nombre: 'Condición insegura - reiterada', hex: '#FF7A00' },
  rojo: { nombre: 'Condición grave', hex: '#E30613' },
};

function formatearFechaHoy() {
  const hoy = new Date();
  const dia = String(hoy.getDate()).padStart(2, '0');
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const anio = hoy.getFullYear();
  return `${dia}/${mes}/${anio}`;
}

// Achica la foto (lado más largo 1280 px, JPEG 70%) y la devuelve en base64 para el PDF.
// Si no se puede achicar, usa la foto original.
const LADO_MAX = 1280;
async function fotoParaPdf(uri) {
  try {
    const { ImageManipulator, SaveFormat } = require('expo-image-manipulator');
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    let imagen = original;
    if (Math.max(original.width, original.height) > LADO_MAX) {
      const ctx = ImageManipulator.manipulate(uri);
      ctx.resize(original.width >= original.height ? { width: LADO_MAX } : { height: LADO_MAX });
      imagen = await ctx.renderAsync();
    }
    const r = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
    if (r.base64) return r.base64;
  } catch (e) {
    console.log('No se pudo achicar la foto, uso la original:', e?.message || e);
  }
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
}

export default function InformeFotograficoScreen({ navigation }) {
  const visita = useVisita();
  const [etapa, setEtapa] = useState('datos'); // 'datos' o 'lista'
  const [obra, setObra] = useState(visita.obra || '');
  const [fecha, setFecha] = useState(visita.fecha || formatearFechaHoy());
  const [hallazgos, setHallazgos] = useState([]);
  const [generandoPdf, setGenerandoPdf] = useState(false);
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
      const encontrada = await buscarAuditoriaEnProgreso('fotografico');
      if (encontrada) {
        Alert.alert(
          'Informe sin terminar',
          `Tenés un Informe Fotográfico de "${encontrada.obra}" (${encontrada.fecha}) sin terminar. ¿Querés continuarlo?`,
          [
            { text: 'Empezar nuevo', style: 'cancel', onPress: () => setCargandoInicio(false) },
            { text: 'Continuar', onPress: () => continuarInforme(encontrada) },
          ]
        );
      } else {
        setCargandoInicio(false);
      }
    } catch (error) {
      console.log('Error buscando informe fotográfico en progreso:', error);
      setCargandoInicio(false);
    }
  };

  const continuarInforme = (encontrada) => {
    setAuditoriaId(encontrada.id);
    setObra(encontrada.obra);
    setFecha(encontrada.fecha);
    setHallazgos(encontrada.hallazgos || []);
    visita.iniciarVisita(encontrada.obra, encontrada.fecha);
    setEtapa('lista');
    setCargandoInicio(false);
  };

  const programarGuardado = (nuevosHallazgos) => {
    if (!auditoriaId) return;
    if (timerGuardado.current) clearTimeout(timerGuardado.current);
    timerGuardado.current = setTimeout(() => {
      actualizarProgresoFotografico(auditoriaId, nuevosHallazgos).catch((error) => {
        console.log('Error guardando progreso fotográfico:', error);
      });
    }, 2000);
  };

  const [modalVisible, setModalVisible] = useState(false);
  const [editandoId, setEditandoId] = useState(null);

  const [busqueda, setBusqueda] = useState('');
  const [riesgoSeleccionado, setRiesgoSeleccionado] = useState(null);
  const [esManual, setEsManual] = useState(false);
  const [textoManual, setTextoManual] = useState('');
  const [comentario, setComentario] = useState('');
  const [colorSeleccionado, setColorSeleccionado] = useState('naranja');
  const [fotos, setFotos] = useState([]); // array de URIs

  const iniciarInforme = async () => {
    if (!obra || !fecha) {
      Alert.alert('Error', 'Completá obra y fecha antes de continuar');
      return;
    }
    if (!visita.hayVisitaActiva) {
      visita.iniciarVisita(obra, fecha);
    }
    try {
      const nuevoId = await crearAuditoriaEnProgreso('fotografico', obra, fecha);
      setAuditoriaId(nuevoId);
    } catch (error) {
      console.log('Error creando informe fotográfico en Firestore:', error);
    }
    setEtapa('lista');
  };

  const resetearFormulario = () => {
    setBusqueda('');
    setRiesgoSeleccionado(null);
    setEsManual(false);
    setTextoManual('');
    setComentario('');
    setColorSeleccionado('naranja');
    setFotos([]);
  };

  const abrirModalNuevo = () => {
    setEditandoId(null);
    resetearFormulario();
    setModalVisible(true);
  };

  const abrirModalEditar = (hallazgo) => {
    setEditandoId(hallazgo.id);
    setBusqueda('');
    if (hallazgo.esManual) {
      setEsManual(true);
      setTextoManual(hallazgo.texto);
    } else {
      setEsManual(false);
      setTextoManual('');
    }
    setRiesgoSeleccionado({ texto: hallazgo.texto, normativa: hallazgo.normativa, categoria: hallazgo.categoria });
    setComentario(hallazgo.comentario || '');
    setColorSeleccionado(hallazgo.color);
    setFotos(hallazgo.fotos || []);
    setModalVisible(true);
  };

  const tomarFoto = async () => {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Permiso necesario', 'Necesitamos acceso a la cámara para sacar la foto');
      return;
    }
    const resultado = await ImagePicker.launchCameraAsync({ quality: 0.6, allowsEditing: false });
    if (!resultado.canceled) {
      setFotos((prev) => [...prev, resultado.assets[0].uri]);
    }
  };

  const elegirDeGaleria = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Permiso necesario', 'Necesitamos acceso a tus fotos');
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({ quality: 0.6, allowsEditing: false, allowsMultipleSelection: true });
    if (!resultado.canceled) {
      const nuevasUris = resultado.assets.map((a) => a.uri);
      setFotos((prev) => [...prev, ...nuevasUris]);
    }
  };

  const borrarFoto = (index) => {
    setFotos((prev) => prev.filter((_, i) => i !== index));
  };

  const guardarHallazgo = () => {
    if (esManual) {
      if (!textoManual.trim()) {
        Alert.alert('Error', 'Escribí la observación manual');
        return;
      }
    } else if (!riesgoSeleccionado) {
      Alert.alert('Error', 'Elegí un riesgo/observación de la lista, o usá la opción "Otro"');
      return;
    }
    if (fotos.length === 0) {
      Alert.alert('Error', 'Sacá o elegí al menos una foto para este hallazgo');
      return;
    }

    const datosHallazgo = esManual
      ? { texto: textoManual.trim(), normativa: 'Observación manual', categoria: 'Otro', esManual: true, comentario, color: colorSeleccionado, fotos }
      : { ...riesgoSeleccionado, esManual: false, comentario, color: colorSeleccionado, fotos };

    let nuevosHallazgos;
    if (editandoId) {
      nuevosHallazgos = hallazgos.map((h) => (h.id === editandoId ? { ...h, ...datosHallazgo } : h));
    } else {
      nuevosHallazgos = [...hallazgos, { id: Date.now().toString(), ...datosHallazgo }];
    }
    setHallazgos(nuevosHallazgos);
    programarGuardado(nuevosHallazgos);
    setModalVisible(false);
  };

  const borrarHallazgo = (id) => {
    Alert.alert('Confirmar', '¿Borrar este hallazgo?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => {
          const nuevosHallazgos = hallazgos.filter((h) => h.id !== id);
          setHallazgos(nuevosHallazgos);
          programarGuardado(nuevosHallazgos);
        } },
    ]);
  };

  // Buscador directo: filtra los ítems (checklist + observaciones prearmadas) por palabra
  const riesgosFiltrados = busqueda.trim().length > 0
    ? bancoDeRiesgos.filter((r) => r.texto.toLowerCase().includes(busqueda.toLowerCase())).slice(0, 25)
    : [];

  const generarHtml = async () => {
    // Convertimos cada foto de cada hallazgo a base64, numerando las ilustraciones de forma correlativa
    let numeroIlustracion = 1;
    const filasHtml = [];

    for (const h of hallazgos) {
      // De a una foto por vez y achicadas: con fotos en tamaño original el PDF sale en blanco por falta de memoria
      const fotosBase64 = [];
      for (const uri of h.fotos) {
        fotosBase64.push(await fotoParaPdf(uri));
      }

      fotosBase64.forEach((base64, index) => {
        const esLaPrimera = index === 0;
        filasHtml.push(`
          <tr style="border-bottom:1px solid #e0e0e0;">
            <td style="width:25%; padding:14px; background:${COLORES[h.color].hex}; vertical-align:top;">
              <strong style="color:#1a3a5c;">${COLORES[h.color].nombre}</strong>
            </td>
            <td style="width:35%; padding:14px; vertical-align:top; font-size:12px;">
              ${esLaPrimera ? `
                <strong>${h.texto}</strong>
                ${h.comentario ? `<p style="margin-top:6px;">${h.comentario}</p>` : ''}
                <p style="color:#1a3a5c; font-style:italic; margin-top:6px;">${h.normativa}</p>
                <p style="color:#7a99b8; font-size:11px; margin-top:6px;">Riesgo asociado: ${h.categoria}</p>
              ` : `<p style="color:#7a99b8; font-style:italic;">(continuación del hallazgo anterior)</p>`}
            </td>
            <td style="width:40%; padding:14px; text-align:center;">
              <img src="data:image/jpeg;base64,${base64}" style="max-width:100%; max-height:440px; border-radius:8px; border:1px solid #e0e0e0;" />
              <p style="font-size:11px; color:#555; font-style:italic; margin-top:4px;">Ilustración ${numeroIlustracion}</p>
            </td>
          </tr>
        `);
        numeroIlustracion++;
      });
    }

    const filas = filasHtml.join('');

    return `
      <html>
        <head><meta charset="utf-8" /></head>
        <body style="font-family: Arial, sans-serif; color:#222; padding:20px;">
          <table style="width:100%; border-bottom:3px solid #1a3a5c; margin-bottom:16px;">
            <tr>
              <td style="width:180px;"><img src="data:image/png;base64,${LOGO_TOSUD_BASE64}" style="max-width:160px; max-height:60px;" /></td>
              <td style="text-align:right; font-size:14px; color:#1a3a5c;">
                AUDITORÍA FOTOGRÁFICA DE OBRA<br/>
                Informe complementario de visita técnica
              </td>
            </tr>
          </table>

          <table style="width:100%; margin-bottom:16px; font-size:13px;">
            <tr>
              <td style="width:50%;"><strong>Obra:</strong> ${obra}</td>
              <td style="width:50%;"><strong>Fecha:</strong> ${fecha}</td>
            </tr>
          </table>

          <table style="width:100%; border-collapse:collapse; border:1px solid #e0e0e0; border-radius:8px;">
            ${filas}
          </table>

          <table style="width:100%; margin-top:24px; border-top:2px solid #1a3a5c; padding-top:10px; font-size:11px;">
            <tr>
              <td style="font-weight:bold; padding-right:10px;">REFERENCIAS:</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#00C853; margin-right:4px;"></span> Condición segura</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#FFD600; margin-right:4px;"></span> Condición insegura</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#FF7A00; margin-right:4px;"></span> Condición insegura - reiterada</td>
              <td><span style="display:inline-block; width:12px; height:12px; background:#E30613; margin-right:4px;"></span> Condición grave</td>
            </tr>
          </table>
        </body>
      </html>
    `;
  };

  const generarPdf = async () => {
    const html = await generarHtml();
    const { uri } = await Print.printToFileAsync({ html });
    return uri;
  };

  const guardarYVolver = async () => {
    if (hallazgos.length === 0) {
      Alert.alert('Error', 'Agregá al menos un hallazgo antes de finalizar');
      return;
    }
    setGenerandoPdf(true);
    try {
      const uri = await generarPdf();
      if (auditoriaId) {
        await marcarFotograficoCompleto(auditoriaId, hallazgos.length);
        try {
          await subirPdfYGuardarUrl(auditoriaId, 'fotografico', uri);
        } catch (error) {
          console.log('Error subiendo PDF a Storage:', error);
        }
      }
      await visita.registrarModuloCompletado('InformeFotografico', uri, `${hallazgos.length} hallazgo(s)`);
      navigation.navigate('Dashboard');
    } catch (error) {
      Alert.alert('Error al generar PDF', String(error.message || error));
    } finally {
      setGenerandoPdf(false);
    }
  };

  const enviarSoloEste = async () => {
    if (hallazgos.length === 0) {
      Alert.alert('Error', 'Agregá al menos un hallazgo antes de enviar');
      return;
    }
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
        subject: `Informe Fotográfico - ${obra} - ${fecha}`,
        body: `Se adjunta el informe fotográfico de obra correspondiente a ${obra}, fecha ${fecha}.\n\nCantidad de hallazgos: ${hallazgos.length}`,
        attachments: [uri],
      });
      if (auditoriaId) {
        await marcarFotograficoCompleto(auditoriaId, hallazgos.length);
        try {
          await subirPdfYGuardarUrl(auditoriaId, 'fotografico', uri);
        } catch (error) {
          console.log('Error subiendo PDF a Storage:', error);
        }
      }
      await visita.registrarModuloCompletado('InformeFotografico', uri, `${hallazgos.length} hallazgo(s)`);
    } catch (error) {
      Alert.alert('Error al enviar', String(error.message || error));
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
        <Text style={styles.tituloModulo}>📷 Informe Fotográfico</Text>
        <Text style={styles.subModulo}>Auditoría fotográfica de obra</Text>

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

        <TouchableOpacity style={styles.btnModulo} onPress={iniciarInforme}>
          <Text style={styles.btnTxt}>Comenzar informe</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // -------- ETAPA 2: lista de hallazgos --------
  return (
    <View style={styles.containerModulo}>
      <Text style={styles.tituloModulo}>📷 {obra}</Text>
      <Text style={styles.subModulo}>{fecha}</Text>

      <View style={{ flex: 1 }}>
        <FlatList
          data={hallazgos}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.vacio}>Todavía no agregaste hallazgos</Text>}
          renderItem={({ item }) => (
            <View style={[styles.itemHallazgo, { borderLeftColor: COLORES[item.color].hex }]}>
              <View>
                <Image source={{ uri: item.fotos[0] }} style={styles.miniatura} />
                {item.fotos.length > 1 && (
                  <View style={styles.badgeFotos}>
                    <Text style={styles.badgeFotosTexto}>+{item.fotos.length - 1}</Text>
                  </View>
                )}
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.itemTexto}>{item.texto}</Text>
                {item.comentario ? <Text style={styles.itemComentario}>{item.comentario}</Text> : null}
                <Text style={styles.itemNorma}>{item.normativa}</Text>
                <Text style={[styles.itemColorTag, { color: COLORES[item.color].hex }]}>
                  {COLORES[item.color].nombre}
                </Text>
                <Text style={styles.itemRiesgoAsociado}>Riesgo asociado: {item.categoria}</Text>
              </View>
              <View>
                <TouchableOpacity onPress={() => abrirModalEditar(item)} style={styles.btnIcono}>
                  <Text style={styles.btnIconoTxt}>✏️</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => borrarHallazgo(item.id)} style={styles.btnIcono}>
                  <Text style={styles.btnIconoTxt}>🗑️</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      </View>

      <View style={styles.footerBotones}>
        <TouchableOpacity style={styles.btnModulo} onPress={abrirModalNuevo}>
          <Text style={styles.btnTxt}>+ Agregar hallazgo</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btnModulo, styles.btnFinalizar, { marginTop: 8 }]}
          onPress={guardarYVolver}
          disabled={generandoPdf}
        >
          {generandoPdf
            ? <ActivityIndicator color="#1a3a5c" />
            : <Text style={styles.btnTxt}>✅ Guardar y continuar con otro módulo</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btnSecundario, { marginTop: 8 }]}
          onPress={enviarSoloEste}
          disabled={generandoPdf}
        >
          <Text style={styles.btnSecundarioTxt}>📧 Enviar solo este informe ahora</Text>
        </TouchableOpacity>
      </View>

      {/* MODAL para agregar/editar un hallazgo */}
      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaProvider>
        <MarcoModal>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.tituloModulo}>{editandoId ? 'Editar hallazgo' : 'Nuevo hallazgo'}</Text>

            <Text style={styles.label}>1. Buscá el riesgo/observación</Text>
            <TextInput
              style={styles.inputModulo}
              placeholder="Ej: andamio, tablero, escalera..."
              placeholderTextColor="#7a99b8"
              value={busqueda}
              onChangeText={(texto) => {
                setBusqueda(texto);
                setEsManual(false);
              }}
            />

            {riesgoSeleccionado && !esManual && (
              <View style={styles.riesgoElegidoBox}>
                <Text style={styles.riesgoElegidoTexto}>{riesgoSeleccionado.texto}</Text>
                <Text style={styles.riesgoElegidoNorma}>{riesgoSeleccionado.normativa}</Text>
              </View>
            )}

            {riesgosFiltrados.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={styles.opcionRiesgo}
                onPress={() => {
                  setRiesgoSeleccionado(r);
                  setEsManual(false);
                  setBusqueda('');
                }}
              >
                <Text style={styles.opcionRiesgoTexto}>{r.texto}</Text>
                <Text style={styles.opcionRiesgoCategoria}>{r.categoria}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[styles.opcionRiesgo, styles.opcionOtro, esManual && styles.opcionOtroActiva]}
              onPress={() => {
                setEsManual(true);
                setRiesgoSeleccionado(null);
                setBusqueda('');
              }}
            >
              <Text style={styles.opcionOtroTexto}>✏️ Otro (no está en la lista, escribir a mano)</Text>
            </TouchableOpacity>

            {esManual && (
              <TextInput
                style={[styles.inputModulo, { height: 70, textAlignVertical: 'top', marginTop: 8 }]}
                placeholder="Describí la observación..."
                placeholderTextColor="#7a99b8"
                value={textoManual}
                onChangeText={setTextoManual}
                multiline
              />
            )}
            {esManual && (
              <BotonIA
                valor={textoManual}
                onUsar={setTextoManual}
                contexto='Es la descripción de una observación o desvío de HyS en obra. Redactala como observación (por ejemplo "Se observa...").'
              />
            )}

            <Text style={styles.label}>2. Fotos del hallazgo</Text>
            {fotos.length === 0 ? (
              <View style={styles.fotoVacia}>
                <Text style={styles.fotoVaciaTexto}>Sin fotos todavía</Text>
              </View>
            ) : (
              <View style={styles.galeriaFotos}>
                {fotos.map((uri, index) => (
                  <View key={index} style={styles.galeriaItem}>
                    <Image source={{ uri }} style={styles.galeriaMiniatura} />
                    <TouchableOpacity style={styles.galeriaBorrar} onPress={() => borrarFoto(index)}>
                      <Text style={styles.galeriaBorrarTexto}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.btnSecundario, { flex: 1 }]} onPress={tomarFoto}>
                <Text style={styles.btnSecundarioTxt}>📸 Sacar foto</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnSecundario, { flex: 1 }]} onPress={elegirDeGaleria}>
                <Text style={styles.btnSecundarioTxt}>🖼️ Galería</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>3. Comentario adicional (opcional)</Text>
            <TextInput
              style={[styles.inputModulo, { height: 80, textAlignVertical: 'top' }]}
              placeholder="Ej: se solicita adecuación de forma inmediata..."
              placeholderTextColor="#7a99b8"
              value={comentario}
              onChangeText={setComentario}
              multiline
            />
            <BotonIA
              valor={comentario}
              onUsar={setComentario}
              contexto='Es el comentario adicional de un hallazgo: la medida correctiva o lo que se solicita. Redactalo como acción requerida (por ejemplo "Se solicita...").'
            />

            <Text style={styles.label}>4. Nivel de gravedad</Text>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {Object.keys(COLORES).map((key) => (
                <TouchableOpacity
                  key={key}
                  style={[
                    styles.botonColor,
                    { backgroundColor: COLORES[key].hex },
                    colorSeleccionado === key && styles.botonColorActivo,
                  ]}
                  onPress={() => setColorSeleccionado(key)}
                >
                  <Text style={styles.botonColorTexto}>
                    {COLORES[key].nombre}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={[styles.btnModulo, { marginTop: 24 }]} onPress={guardarHallazgo}>
              <Text style={styles.btnTxt}>Guardar hallazgo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnSecundario, { marginTop: 10, marginBottom: 40 }]}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.btnSecundarioTxt}>Cancelar</Text>
            </TouchableOpacity>
          </ScrollView>
        </MarcoModal>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

// Contenedor del formulario: deja libres la barra de arriba y los botones del celular, y sube con el teclado
function MarcoModal({ children }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={[styles.containerModulo, { paddingTop: 20 + insets.top, paddingBottom: insets.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  containerModulo: { flex: 1, backgroundColor: '#1a3a5c', padding: 20 },
  footerBotones: { paddingTop: 10, paddingBottom: 24 },
  tituloModulo: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 4, marginTop: 10 },
  subModulo: { color: '#B5D4F4', fontSize: 13, marginBottom: 16 },
  inputModulo: {
    backgroundColor: '#ffffff18', borderWidth: 1, borderColor: '#ffffff33',
    borderRadius: 10, padding: 14, color: '#fff', fontSize: 15, marginBottom: 12
  },
  btnModulo: { backgroundColor: '#F4A836', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 10 },
  btnFinalizar: { backgroundColor: '#4cd964' },
  btnTxt: { color: '#1a3a5c', fontWeight: '700', fontSize: 16 },
  vacio: { color: '#7a99b8', textAlign: 'center', marginTop: 30, fontSize: 14 },

  itemHallazgo: {
    flexDirection: 'row', backgroundColor: '#ffffff14', borderRadius: 10,
    padding: 10, marginBottom: 10, borderLeftWidth: 5, alignItems: 'center'
  },
  miniatura: { width: 54, height: 54, borderRadius: 8, backgroundColor: '#00000033' },
  badgeFotos: { position: 'absolute', bottom: -4, right: -4, backgroundColor: '#1a3a5c', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: '#fff' },
  badgeFotosTexto: { color: '#fff', fontSize: 10, fontWeight: '700' },
  itemTexto: { color: '#fff', fontSize: 13, fontWeight: '600' },
  itemComentario: { color: '#fff', fontSize: 12, marginTop: 2, fontStyle: 'italic' },
  itemNorma: { color: '#B5D4F4', fontSize: 11, marginTop: 2, fontStyle: 'italic' },
  itemColorTag: { fontSize: 11, fontWeight: '700', marginTop: 4 },
  itemRiesgoAsociado: { color: '#7a99b8', fontSize: 10, marginTop: 4, fontWeight: '600' },
  btnIcono: { padding: 6 },
  btnIconoTxt: { fontSize: 16 },

  label: { color: '#F4A836', fontWeight: '700', fontSize: 14, marginTop: 18, marginBottom: 8 },

  riesgoElegidoBox: { backgroundColor: '#4cd96433', borderRadius: 8, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#4cd964' },
  riesgoElegidoTexto: { color: '#fff', fontSize: 13, fontWeight: '600' },
  riesgoElegidoNorma: { color: '#B5D4F4', fontSize: 11, marginTop: 2, fontStyle: 'italic' },
  opcionRiesgo: { backgroundColor: '#ffffff10', borderRadius: 8, padding: 10, marginBottom: 6 },
  opcionRiesgoTexto: { color: '#fff', fontSize: 13 },
  opcionRiesgoCategoria: { color: '#7a99b8', fontSize: 10, marginTop: 2, textTransform: 'uppercase' },
  opcionOtro: { backgroundColor: '#ffffff08', borderWidth: 1, borderColor: '#ffffff33', borderStyle: 'dashed', marginTop: 4 },
  opcionOtroActiva: { backgroundColor: '#F4A83633', borderColor: '#F4A836', borderStyle: 'solid' },
  opcionOtroTexto: { color: '#B5D4F4', fontSize: 13, fontStyle: 'italic' },

  fotoPreview: { width: '100%', height: 180, borderRadius: 10, marginBottom: 10, backgroundColor: '#00000033' },
  fotoVacia: { width: '100%', height: 100, borderRadius: 10, marginBottom: 10, backgroundColor: '#ffffff10', justifyContent: 'center', alignItems: 'center' },
  fotoVaciaTexto: { color: '#7a99b8', fontSize: 13 },

  galeriaFotos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
  galeriaItem: { position: 'relative' },
  galeriaMiniatura: { width: 70, height: 70, borderRadius: 8, backgroundColor: '#00000033' },
  galeriaBorrar: { position: 'absolute', top: -6, right: -6, backgroundColor: '#ff453a', borderRadius: 10, width: 20, height: 20, justifyContent: 'center', alignItems: 'center' },
  galeriaBorrarTexto: { color: '#fff', fontSize: 12, fontWeight: '700' },

  btnSecundario: { backgroundColor: '#ffffff18', borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#ffffff33' },
  btnSecundarioTxt: { color: '#fff', fontWeight: '600', fontSize: 14 },

  botonColor: { minWidth: '47%', flexGrow: 1, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', opacity: 0.5 },
  botonColorActivo: { opacity: 1, borderWidth: 2, borderColor: '#fff' },
  botonColorTexto: { color: '#1a3a5c', fontWeight: '700', fontSize: 11, textAlign: 'center' },
});