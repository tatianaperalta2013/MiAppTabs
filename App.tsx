import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { VisitaProvider } from './src/context/VisitaContext';

import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import AuditoriaHySScreen from './src/screens/AuditoriaHySScreen';
import Auditoria5SScreen from './src/screens/Auditoria5SScreen';
import InformeFotograficoScreen from './src/screens/InformeFotograficoScreen';

// Definimos los nombres de pantalla y qué parámetros recibe cada una.
// "undefined" significa que esa pantalla no necesita recibir ningún parámetro.
export type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  InformeFotografico: undefined;
  AuditoriaHyS: undefined;
  Auditoria5S: undefined;
  ControlDocumental: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Tipamos las props que recibe el componente placeholder
type ProximamenteScreenProps = {
  route: RouteProp<RootStackParamList, keyof RootStackParamList>;
};

// Placeholder temporal para los módulos que todavía no construimos
function ProximamenteScreen({ route }: ProximamenteScreenProps) {
  return (
    <View style={styles.containerProx}>
      <Text style={styles.tituloProx}>{route.name}</Text>
      <Text style={styles.subProx}>Próximamente 🚧</Text>
    </View>
  );
}

export default function App() {
  return (
    <VisitaProvider>
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Login">
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
          <Stack.Screen name="InformeFotografico" component={InformeFotograficoScreen} options={{ title: 'Informe Fotográfico' }} />
          <Stack.Screen name="AuditoriaHyS" component={AuditoriaHySScreen} options={{ title: 'Auditoría HyS' }} />
          <Stack.Screen name="Auditoria5S" component={Auditoria5SScreen} options={{ title: 'Auditoría 5S' }} />
          <Stack.Screen name="ControlDocumental" component={ProximamenteScreen} options={{ title: 'Control Documental' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </VisitaProvider>
  );
}

const styles = StyleSheet.create({
  containerProx: { flex: 1, backgroundColor: '#1a3a5c', justifyContent: 'center', alignItems: 'center' },
  tituloProx: { color: '#fff', fontSize: 22, fontWeight: '700' },
  subProx: { color: '#B5D4F4', fontSize: 15, marginTop: 10 },
});