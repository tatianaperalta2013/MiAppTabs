import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const HomeScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Inicio</Text>
      <Text style={styles.descripcion}>Bienvenido a la pantalla de inicio</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0e6ff',
  },
  titulo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#4a148c',
    marginBottom: 10,
  },
  descripcion: {
    fontSize: 16,
    color: '#7b1fa2',
  },
});

export default HomeScreen;