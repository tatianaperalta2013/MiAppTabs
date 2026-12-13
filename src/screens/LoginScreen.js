import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform
} from 'react-native';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

// Permite entrar con un "usuario" (por ejemplo un DNI) en vez de un email.
// Si lo que se escribe no tiene @, se le agrega este dominio por detrás.
// Ejemplo: 35845074  ->  35845074@audithys.firebaseapp.com
const DOMINIO_USUARIOS = 'audithys.firebaseapp.com';

function aEmailDeLogin(texto) {
  const limpio = (texto || '').trim().toLowerCase();
  if (!limpio) return '';
  return limpio.includes('@') ? limpio : `${limpio}@${DOMINIO_USUARIOS}`;
}

export default function LoginScreen({ navigation }) {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [modo, setModo] = useState('login');

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Por favor completá todos los campos');
      return;
    }
    setLoading(true);
    try {
      const credenciales = await signInWithEmailAndPassword(auth, aEmailDeLogin(email), password);
      const uid = credenciales.user.uid;

      // Leer rol desde Firestore
      const snap = await getDoc(doc(db, 'usuarios', uid));
      const rol = snap.exists() ? snap.data().rol : 'usuario';

      // 'admin' entra al Panel Admin.
      // 'premium' y 'usuario' entran a la pantalla de módulos
      // (premium ve además los botones de Reportes y Panel Admin).
      if (rol === 'admin') {
        navigation.replace('AdminDashboard');
      } else {
        navigation.replace('Dashboard');
      }
    } catch (error) {
      Alert.alert('Error', 'Email o contraseña incorrectos');
    } finally {
      setLoading(false);
    }
  };

  const handleRegistro = async () => {
    if (!nombre || !email || !password) {
      Alert.alert('Error', 'Por favor completá todos los campos');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres');
      return;
    }
    setLoading(true);
    try {
      const credenciales = await createUserWithEmailAndPassword(auth, email, password);
      const uid = credenciales.user.uid;
      await setDoc(doc(db, 'usuarios', uid), {
        nombre: nombre,
        email: email,
        rol: 'usuario',
        logoUrl: null,
        gamaColor: 'azul',
        empresaId: 'tosud',
        creadoEn: new Date(),
      });
      Alert.alert('Cuenta creada', 'Ahora completá tu perfil');
      navigation.replace('CompletarPerfil');
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert('Error', 'Ese email ya está registrado');
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert('Error', 'El email no es válido');
      } else {
        Alert.alert('Error', 'No se pudo crear la cuenta');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePresionar = () => {
    if (modo === 'login') handleLogin();
    else handleRegistro();
  };

  const cambiarModo = () => {
    setModo(modo === 'login' ? 'registro' : 'login');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.inner}>
        <View style={styles.logoBox}>
          <Text style={styles.logoIcon}>🛡️</Text>
          <Text style={styles.logoTitle}>AppHyS</Text>
          <Text style={styles.logoSub}>Higiene y Seguridad</Text>
        </View>

        {modo === 'registro' && (
          <>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              style={styles.input}
              placeholder="Tu nombre completo"
              placeholderTextColor="#aaa"
              value={nombre}
              onChangeText={setNombre}
            />
          </>
        )}

        <Text style={styles.label}>Correo electrónico</Text>
        <TextInput
          style={styles.input}
          placeholder={modo === 'login' ? 'Email o usuario' : 'tu@correo.com'}
          placeholderTextColor="#aaa"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Contraseña</Text>
        <TextInput
          style={styles.input}
          placeholder="••••••••"
          placeholderTextColor="#aaa"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity style={styles.btn} onPress={handlePresionar} disabled={loading}>
          {loading
            ? <ActivityIndicator color="#1a3a5c" />
            : <Text style={styles.btnText}>{modo === 'login' ? 'Ingresar' : 'Crear cuenta'}</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity onPress={cambiarModo} style={styles.linkContainer}>
          <Text style={styles.link}>
            {modo === 'login' ? '¿No tenés cuenta? Registrate' : '¿Ya tenés cuenta? Ingresá'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a3a5c' },
  inner: { flex: 1, justifyContent: 'center', padding: 28 },
  logoBox: { alignItems: 'center', marginBottom: 40 },
  logoIcon: { fontSize: 48, marginBottom: 8 },
  logoTitle: { fontSize: 28, fontWeight: '700', color: '#fff' },
  logoSub: { fontSize: 14, color: '#B5D4F4', marginTop: 4 },
  label: { color: '#B5D4F4', fontSize: 13, marginBottom: 6, marginTop: 14 },
  input: {
    backgroundColor: '#ffffff18', borderWidth: 1, borderColor: '#ffffff33',
    borderRadius: 10, padding: 14, color: '#fff', fontSize: 15
  },
  btn: { backgroundColor: '#F4A836', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 28 },
  btnText: { color: '#1a3a5c', fontWeight: '700', fontSize: 16 },
  linkContainer: { marginTop: 18, alignItems: 'center' },
  link: { color: '#B5D4F4', fontSize: 14, textDecorationLine: 'underline' },
});