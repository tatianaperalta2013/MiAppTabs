import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, Image, ScrollView
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from '../config/firebase';

const GAMAS = [
  { id: 'azul', nombre: 'Azul', color: '#1a3a5c' },
  { id: 'naranja', nombre: 'Naranja', color: '#D9600A' },
  { id: 'verde', nombre: 'Verde', color: '#2E7D32' },
];

export default function CompletarPerfilScreen({ navigation }) {
  const [logoUri, setLogoUri] = useState(null);
  const [gamaSeleccionada, setGamaSeleccionada] = useState('azul');
  const [loading, setLoading] = useState(false);

  const elegirLogo = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Permiso necesario', 'Necesitamos acceso a tus fotos para elegir el logo');
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!resultado.canceled) {
      setLogoUri(resultado.assets[0].uri);
    }
  };

  const guardarPerfil = async () => {
    setLoading(true);
    try {
      const uid = auth.currentUser.uid;
      let logoUrl = null;

      if (logoUri) {
        const respuesta = await fetch(logoUri);
        const blob = await respuesta.blob();
        const referenciaStorage = ref(storage, `logos/${uid}.jpg`);
        await uploadBytes(referenciaStorage, blob);
        logoUrl = await getDownloadURL(referenciaStorage);
      }

      await updateDoc(doc(db, 'usuarios', uid), {
        logoUrl: logoUrl,
        gamaColor: gamaSeleccionada,
      });

      navigation.replace('Dashboard');
    } catch (error) {
      console.log(error);
      Alert.alert('Error', 'No se pudo guardar el perfil. Podés completarlo después.');
      navigation.replace('Dashboard');
    } finally {
      setLoading(false);
    }
  };

  const omitir = () => {
    navigation.replace('Dashboard');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.inner}>
      <Text style={styles.titulo}>Completá tu perfil</Text>
      <Text style={styles.subtitulo}>Esto se va a usar en tus informes y auditorías</Text>

      <Text style={styles.label}>Logo de tu empresa</Text>
      <TouchableOpacity style={styles.logoBox} onPress={elegirLogo}>
        {logoUri ? (
          <Image source={{ uri: logoUri }} style={styles.logoPreview} />
        ) : (
          <Text style={styles.logoPlaceholder}>Tocá para elegir un logo</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.label}>Gama de colores</Text>
      <View style={styles.gamasContainer}>
        {GAMAS.map((gama) => (
          <TouchableOpacity
            key={gama.id}
            style={[
              styles.gamaOpcion,
              { backgroundColor: gama.color },
              gamaSeleccionada === gama.id && styles.gamaSeleccionada,
            ]}
            onPress={() => setGamaSeleccionada(gama.id)}
          >
            <Text style={styles.gamaTexto}>{gama.nombre}</Text>
            {gamaSeleccionada === gama.id && <Text style={styles.check}>✓</Text>}
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.btn} onPress={guardarPerfil} disabled={loading}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.btnText}>Guardar y continuar</Text>
        }
      </TouchableOpacity>

      <TouchableOpacity onPress={omitir} style={styles.omitirContainer}>
        <Text style={styles.omitirTexto}>Omitir por ahora</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  inner: { padding: 24, paddingTop: 60 },
  titulo: { fontSize: 24, fontWeight: '700', color: '#1a3a5c' },
  subtitulo: { fontSize: 14, color: '#666', marginTop: 6, marginBottom: 28 },
  label: { fontSize: 14, fontWeight: '600', color: '#1a3a5c', marginBottom: 10, marginTop: 18 },
  logoBox: {
    height: 140, borderRadius: 12, borderWidth: 2, borderColor: '#ddd',
    borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#fafafa', overflow: 'hidden',
  },
  logoPreview: { width: '100%', height: '100%', resizeMode: 'contain' },
  logoPlaceholder: { color: '#999', fontSize: 14 },
  gamasContainer: { gap: 10 },
  gamaOpcion: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderRadius: 10, opacity: 0.6,
  },
  gamaSeleccionada: { opacity: 1, borderWidth: 2, borderColor: '#fff' },
  gamaTexto: { color: '#fff', fontWeight: '600', fontSize: 15 },
  check: { color: '#fff', fontWeight: '700', fontSize: 16 },
  btn: {
    backgroundColor: '#F4A836', borderRadius: 10,
    padding: 16, alignItems: 'center', marginTop: 32,
  },
  btnText: { color: '#1a3a5c', fontWeight: '700', fontSize: 16 },
  omitirContainer: { marginTop: 16, alignItems: 'center' },
  omitirTexto: { color: '#999', fontSize: 14, textDecorationLine: 'underline' },
});