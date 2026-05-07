import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

type Props = {
  navigation: any;
};

const ListaScreen: React.FC<Props> = ({ navigation }) => {
  const items = [
    { id: 1, nombre: 'Producto 1' },
    { id: 2, nombre: 'Producto 2' },
    { id: 3, nombre: 'Producto 3' },
  ];

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Lista de Productos</Text>
      {items.map((item) => (
        <TouchableOpacity
          key={item.id}
          style={styles.boton}
          onPress={() => navigation.navigate('Detalle', { id: item.id })}
        >
          <Text style={styles.botonTexto}>{item.nombre}</Text>
        </TouchableOpacity>
      ))}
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
    marginBottom: 30,
  },
  boton: {
    backgroundColor: '#4a148c',
    padding: 15,
    borderRadius: 10,
    width: 200,
    alignItems: 'center',
    marginBottom: 15,
  },
  botonTexto: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default ListaScreen;