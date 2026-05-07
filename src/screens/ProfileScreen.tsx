import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const ProfileScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Mi cuenta</Text>
      <Text style={styles.descripcion}>Aquí podés ver tu perfil</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e0f7f0',
  },
  titulo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#00695c',
    marginBottom: 10,
  },
  descripcion: {
    fontSize: 16,
    color: '#00897b',
  },
});

export default ProfileScreen;