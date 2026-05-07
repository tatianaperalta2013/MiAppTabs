import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import ListaScreen from '../screens/ListaScreen';
import DetalleScreen from '../screens/DetalleScreen';

const Stack = createStackNavigator();

const HomeStack = () => {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Lista" component={ListaScreen} />
      <Stack.Screen name="Detalle" component={DetalleScreen} />
    </Stack.Navigator>
  );
};

export default HomeStack;