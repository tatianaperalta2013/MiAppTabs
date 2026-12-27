import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { VisitaProvider } from './src/context/VisitaContext';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { IAProvider } from './src/ia/IAProvider';

import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import AdminDashboardScreen from './src/screens/AdminDashboardScreen';
import MisAuditoriasScreen from './src/screens/MisAuditoriasScreen';
import AuditoriaHySScreen from './src/screens/AuditoriaHySScreen';
import Auditoria5SScreen from './src/screens/Auditoria5SScreen';
import InformeFotograficoScreen from './src/screens/InformeFotograficoScreen';
import PerfilScreen from './src/screens/PerfilScreen';
import CompletarPerfilScreen from './src/screens/CompletarPerfilScreen';
import ReportesScreen from './src/screens/ReportesScreen';
import ReportesWebScreen from './src/screens/ReportesWebScreen';

export type RootStackParamList = {
  Login: undefined;
  Dashboard: undefined;
  AdminDashboard: undefined;
  MisAuditorias: undefined;
  InformeFotografico: undefined;
  AuditoriaHyS: { variante?: string } | undefined;
  AuditoriaHyS351: { variante?: string } | undefined;
  Auditoria5S: undefined;
  ControlDocumental: undefined;
  Perfil: undefined;
  CompletarPerfil: undefined;
  Reportes: undefined;
  ReportesWeb: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

type ProximamenteScreenProps = {
  route: RouteProp<RootStackParamList, keyof RootStackParamList>;
};

function ProximamenteScreen({ route }: ProximamenteScreenProps) {
  return (
    <View style={styles.containerProx}>
      <Text style={styles.tituloProx}>{route.name}</Text>
      <Text style={styles.subProx}>Próximamente 🚧</Text>
    </View>
  );
}

// Deja libre el espacio de los botones del celular (atrás / inicio / recientes) en todas las pantallas
function MarcoSeguro({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: '#1a3a5c', paddingBottom: insets.bottom }}>{children}</View>;
}

export default function App() {
  return (
    <SafeAreaProvider>
    <IAProvider>
    <VisitaProvider>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Login"
          screenLayout={({ children }) => <MarcoSeguro>{children}</MarcoSeguro>}
        >
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
          <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ headerShown: false }} />
          <Stack.Screen name="MisAuditorias" component={MisAuditoriasScreen} options={{ title: 'Mis Auditorías' }} />
          <Stack.Screen name="InformeFotografico" component={InformeFotograficoScreen} options={{ title: 'Informe Fotográfico' }} />
          <Stack.Screen name="AuditoriaHyS" component={AuditoriaHySScreen} initialParams={{ variante: 'construccion' }} options={{ title: 'Auditoría HyS' }} />
          <Stack.Screen name="AuditoriaHyS351" component={AuditoriaHySScreen} initialParams={{ variante: 'industria' }} options={{ title: 'Auditoría HyS - Dec. 351/79' }} />
          <Stack.Screen name="Auditoria5S" component={Auditoria5SScreen} options={{ title: 'Auditoría 5S' }} />
          <Stack.Screen name="ControlDocumental" component={ProximamenteScreen} options={{ title: 'Control Documental' }} />
          <Stack.Screen name="Perfil" component={PerfilScreen} options={{ title: 'Mi Perfil' }} />
          <Stack.Screen name="CompletarPerfil" component={CompletarPerfilScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Reportes" component={ReportesScreen} options={{ title: 'Reportes' }} />
          <Stack.Screen name="ReportesWeb" component={ReportesWebScreen} options={{ title: 'Informes web' }} />
        </Stack.Navigator>
      </NavigationContainer>
    </VisitaProvider>
    </IAProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  containerProx: { flex: 1, backgroundColor: '#1a3a5c', justifyContent: 'center', alignItems: 'center' },
  tituloProx: { color: '#fff', fontSize: 22, fontWeight: '700' },
  subProx: { color: '#B5D4F4', fontSize: 15, marginTop: 10 },
});