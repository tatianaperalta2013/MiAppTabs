import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const SearchScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Buscar</Text>
      <Text style={styles.descripcion}>Encontrá lo que estás buscando</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff3e0',
  },
  titulo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#e65100',
    marginBottom: 10,
  },
  descripcion: {
    fontSize: 16,
    color: '#bf360c',
  },
});

export default SearchScreen;