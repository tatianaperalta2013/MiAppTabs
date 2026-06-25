# AppHyS — Aplicación de Auditorías de Higiene y Seguridad

Aplicación móvil desarrollada en React Native + Expo para gestionar auditorías de Higiene y Seguridad en obras de construcción. Permite realizar auditorías HyS (Decreto 911/96), auditorías 5S, informes fotográficos de obra con cámara real, y generar/enviar informes en PDF por correo electrónico.

Proyecto desarrollado como Trabajo Final de la materia **Desarrollo de Aplicaciones para Dispositivos Móviles** — IFTS N°16.

## Descripción

La app está pensada para reemplazar el proceso de auditoría en papel, permitiendo a un profesional de Higiene y Seguridad:

- Iniciar sesión o registrarse con email y contraseña (Firebase Authentication).
- Realizar una **Auditoría HyS** con 252 ítems reales organizados en 34 categorías, con sistema de descuento de puntos por gravedad (-2, -6, -10) y generación de PDF con referencias de cumplimiento.
- Realizar una **Auditoría 5S** con 100 ítems organizados según la metodología Seiri, Seiton, Seiso, Seiketsu, Shitsuke (Pañol y Obra en general), con descuento fijo de 3 puntos por desvío.
- Generar un **Informe Fotográfico** de obra, sacando fotos con la cámara del dispositivo, asociando cada hallazgo a un riesgo del banco de 252 ítems de HyS (o redactando una observación manual), con nivel de gravedad por colores.
- Mantener el contexto de una **visita** (obra + fecha) entre los distintos módulos, viendo qué módulos ya se completaron.
- Generar PDFs con el formato real de informe de auditoría, y enviarlos por correo electrónico (individualmente o todos juntos al finalizar la visita).

## Tecnologías y librerías utilizadas

| Librería | Uso |
|---|---|
| React Native + Expo | Framework base de la aplicación |
| TypeScript | Tipado en el archivo principal de navegación (`App.tsx`) |
| React Navigation (Native Stack) | Navegación entre pantallas |
| Firebase Authentication | Login, registro y persistencia de sesión |
| Firebase Firestore | Preparado para persistencia de datos en la nube |
| expo-image-picker | Captura de fotos con la cámara y selección desde galería |
| expo-print | Generación de informes en PDF a partir de HTML |
| expo-mail-composer | Envío de los informes por correo electrónico |
| expo-file-system | Conversión de imágenes a base64 para incrustarlas en el PDF, y manejo de archivos temporales |

## Estructura de carpetas

```
App_HyS/
├── App.tsx                          # Punto de entrada y navegación (TypeScript)
├── tsconfig.json                    # Configuración de TypeScript
├── app.json                         # Configuración general de Expo
├── index.js                         # Punto de arranque de la app
├── src/
│   ├── config/
│   │   └── firebase.js              # Conexión y configuración de Firebase
│   ├── context/
│   │   └── VisitaContext.js         # Contexto compartido: obra/fecha activa y módulos completados
│   ├── data/
│   │   ├── checklistHyS.js          # 252 ítems de Auditoría HyS (34 categorías)
│   │   └── checklist5S.js           # 100 ítems de Auditoría 5S (5 categorías)
│   └── screens/
│       ├── LoginScreen.js           # Login y registro
│       ├── DashboardScreen.js       # Pantalla principal con los 4 módulos
│       ├── AuditoriaHySScreen.js    # Módulo de Auditoría HyS
│       ├── Auditoria5SScreen.js     # Módulo de Auditoría 5S
│       └── InformeFotograficoScreen.js  # Módulo de Informe Fotográfico
```

## Instalación y ejecución

1. Cloná el repositorio o descomprimí el proyecto.
2. Instalá las dependencias:
   ```
   npm install
   ```
3. Iniciá el servidor de desarrollo:
   ```
   npx expo start --tunnel
   ```
4. Escaneá el código QR con la app **Expo Go** desde un dispositivo Android o iOS.

## Declaración de uso de Inteligencia Artificial

Durante el desarrollo de este proyecto se utilizó asistencia de Inteligencia Artificial (Claude, de Anthropic) como herramienta de apoyo para la escritura de código, la resolución de errores y la organización del proyecto. Todas las decisiones de diseño, la lógica de negocio basada en checklists reales de auditoría (Decreto 911/96, Ley 19.587, metodología 5S) y la validación funcional de cada módulo fueron supervisadas y comprendidas por la autora del proyecto, quien puede explicar el funcionamiento de cada parte del código.

## Autora

Tatiana Peralta — IFTS N°16, Prácticas Profesionalizantes 2.