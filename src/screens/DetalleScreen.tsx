import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

type Props = {
  route: any;
};

const DetalleScreen: React.FC<Props> = ({ route }) => {
  const { id } = route.params;

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Detalle del Producto</Text>
      <Text style={styles.descripcion}>Estás viendo el producto número: {id}</Text>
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
    fontSize: 28,
    fontWeight: 'bold',
    color: '#4a148c',
    marginBottom: 10,
  },
  descripcion: {
    fontSize: 16,
    color: '#7b1fa2',
  },
});

export default DetalleScreen;