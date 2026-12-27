import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import * as MailComposer from 'expo-mail-composer';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { useVisita } from '../context/VisitaContext';

export default function DashboardScreen({ navigation }) {
  const email = auth.currentUser?.email || '';
  const visita = useVisita();
  const [enviando, setEnviando] = React.useState(false);
  const [rol, setRol] = React.useState('usuario');

  // Leer el rol para mostrar los botones de Reportes / Panel Admin
  React.useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    getDoc(doc(db, 'usuarios', uid))
      .then((snap) => {
        if (snap.exists() && snap.data().rol) setRol(snap.data().rol);
      })
      .catch((e) => console.log('No se pudo leer el rol:', e));
  }, []);

  const esAdmin = rol === 'admin' || rol === 'premium';

  const modulos = [
    { nombre: 'Informe Fotográfico', pantalla: 'InformeFotografico', icono: '📷', clave: 'InformeFotografico' },
    { nombre: 'Auditoría HyS', pantalla: 'AuditoriaHyS', icono: '📋', clave: 'AuditoriaHyS' },
    { nombre: 'Auditoría HyS - Dec. 351/79', pantalla: 'AuditoriaHyS351', icono: '🏭', clave: 'AuditoriaHyS351' },
    { nombre: 'Auditoría 5S', pantalla: 'Auditoria5S', icono: '🧹', clave: 'Auditoria5S' },
    { nombre: 'Control Documental', pantalla: 'ControlDocumental', icono: '📁', clave: 'ControlDocumental' },
  ];

  const handleCerrarSesion = () => {
    visita.limpiarVisita();
    auth.signOut().then(() => {
      navigation.replace('Login');
    });
  };

  const handleNuevaVisita = () => {
    Alert.alert('Nueva visita', '¿Querés terminar la visita actual y empezar una nueva en otra obra?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sí, nueva visita', onPress: () => visita.limpiarVisita() },
    ]);
  };

  const handleEnviarTodo = async () => {
    const claves = Object.keys(visita.modulosCompletados);
    const adjuntos = claves.map((clave) => visita.modulosCompletados[clave].uri);
    const listaModulos = claves.map((clave) => visita.nombresModulos[clave]).join(', ');

    if (adjuntos.length === 0) {
      Alert.alert('Sin informes', 'No hay módulos completados para enviar.');
      return;
    }

    const horaActual = new Date().getHours();
    const saludo = horaActual < 12 ? 'Buen día' : 'Buenas tardes';

    setEnviando(true);
    try {
      const disponible = await MailComposer.isAvailableAsync();
      if (!disponible) {
        Alert.alert('Sin app de mail', 'No se encontró una app de correo configurada en el celular.');
        setEnviando(false);
        return;
      }
      await MailComposer.composeAsync({
        recipients: [email],
        subject: `Auditoría - ${visita.obra} - ${visita.fecha}`,
        body: `Estimados,\n\n${saludo}. Espero se encuentren muy bien.\n\nPor la presente se envían los informes correspondientes a la obra ${visita.obra}, realizados en la fecha ${visita.fecha}. Se realizó lo siguiente: ${listaModulos}.\n\nAnte cualquier consulta, quedo a disposición.\n\nSaludos cordiales.`,
        attachments: adjuntos,
      });
    } catch (error) {
      Alert.alert('Error', 'No se pudo enviar el correo: ' + error.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 24, paddingTop: 50 }}>
      <Text style={styles.titulo}>🛡️ AppHyS</Text>
      <Text style={styles.sub}>{email}</Text>

      <View style={styles.botonesTop}>
        <TouchableOpacity onPress={() => navigation.navigate('MisAuditorias')} style={styles.linkBtn}>
          <Text style={styles.linkBtnTexto}>📂 Mis Auditorías</Text>
        </TouchableOpacity>
      </View>

      {esAdmin && (
        <View style={styles.adminBox}>
          <TouchableOpacity onPress={() => navigation.navigate('Reportes')} style={styles.btnReportes}>
            <Text style={styles.btnReportesTxt}>📊 Reportes y dashboard</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('ReportesWeb')} style={[styles.btnReportes, { backgroundColor: '#2E86AB', marginTop: 10 }]}>
            <Text style={[styles.btnReportesTxt, { color: '#fff' }]}>🌐 Informes web (los chicos)</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('AdminDashboard')} style={styles.btnPanel}>
            <Text style={styles.btnPanelTxt}>🛡️ Panel Admin (todas las auditorías)</Text>
          </TouchableOpacity>
        </View>
      )}

      {visita.hayVisitaActiva && (
        <View style={styles.visitaBox}>
          <Text style={styles.visitaTitulo}>Visita en curso</Text>
          <Text style={styles.visitaDato}>{visita.obra} · {visita.fecha}</Text>
          <Text style={styles.visitaContador}>
            {visita.cantidadCompletados} módulo(s) completado(s)
          </Text>
          <TouchableOpacity onPress={handleNuevaVisita} style={styles.linkNuevaVisita}>
            <Text style={styles.linkNuevaVisitaTexto}>Terminar y empezar otra visita</Text>
          </TouchableOpacity>
        </View>
      )}

      {modulos.map((mod) => {
        const completado = !!visita.modulosCompletados[mod.clave];
        return (
          <TouchableOpacity
            key={mod.pantalla}
            style={[styles.cardModulo, completado && styles.cardModuloCompletado]}
            onPress={() => navigation.navigate(mod.pantalla)}
          >
            <Text style={styles.iconoModulo}>{mod.icono}</Text>
            <Text style={styles.nombreModulo}>{mod.nombre}</Text>
            {completado && <Text style={styles.checkCompletado}>✅</Text>}
          </TouchableOpacity>
        );
      })}

      {visita.cantidadCompletados > 0 && (
        <TouchableOpacity
          style={styles.btnEnviarTodo}
          onPress={handleEnviarTodo}
          disabled={enviando}
        >
          {enviando
            ? <ActivityIndicator color="#1a3a5c" />
            : <Text style={styles.btnEnviarTodoTexto}>
                📧 Enviar todo junto ({visita.cantidadCompletados})
              </Text>
          }
        </TouchableOpacity>
      )}

      <TouchableOpacity onPress={handleCerrarSesion} style={styles.linkCerrar}>
        <Text style={styles.linkCerrarTexto}>Cerrar sesión</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  adminBox: { marginBottom: 18, gap: 10 },
  btnReportes: { backgroundColor: '#F4A836', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  btnReportesTxt: { color: '#1a3a5c', fontSize: 16, fontWeight: '700' },
  btnPanel: {
    borderRadius: 10, paddingVertical: 12, alignItems: 'center',
    borderWidth: 1, borderColor: '#F4A836',
  },
  btnPanelTxt: { color: '#F4A836', fontSize: 14, fontWeight: '600' },
  container: { flex: 1, backgroundColor: '#1a3a5c' },
  titulo: { color: '#fff', fontSize: 26, fontWeight: '700', textAlign: 'center' },
  sub: { color: '#B5D4F4', fontSize: 13, textAlign: 'center', marginBottom: 4 },

  botonesTop: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 18 },
  linkBtn: { backgroundColor: '#ffffff14', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  linkBtnTexto: { color: '#F4A836', fontSize: 13, fontWeight: '600' },

  visitaBox: { backgroundColor: '#F4A83622', borderWidth: 1, borderColor: '#F4A836', borderRadius: 12, padding: 14, marginBottom: 18 },
  visitaTitulo: { color: '#F4A836', fontWeight: '700', fontSize: 13, textTransform: 'uppercase' },
  visitaDato: { color: '#fff', fontSize: 15, fontWeight: '600', marginTop: 4 },
  visitaContador: { color: '#B5D4F4', fontSize: 12, marginTop: 4 },
  linkNuevaVisita: { marginTop: 8 },
  linkNuevaVisitaTexto: { color: '#B5D4F4', fontSize: 12, textDecorationLine: 'underline' },

  cardModulo: {
    backgroundColor: '#ffffff14', borderRadius: 12, padding: 18, marginBottom: 14,
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#ffffff22'
  },
  cardModuloCompletado: { borderColor: '#4cd964', backgroundColor: '#4cd96422' },
  iconoModulo: { fontSize: 28, marginRight: 14 },
  nombreModulo: { color: '#fff', fontSize: 17, fontWeight: '600', flex: 1 },
  checkCompletado: { fontSize: 18 },

  btnEnviarTodo: { backgroundColor: '#4cd964', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 6, marginBottom: 10 },
  btnEnviarTodoTexto: { color: '#1a3a5c', fontWeight: '700', fontSize: 16 },

  linkCerrar: { marginTop: 20, alignItems: 'center' },
  linkCerrarTexto: { color: '#B5D4F4', fontSize: 14, textDecorationLine: 'underline' },
});