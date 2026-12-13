// Checklist de Auditoría HyS - INDUSTRIA - TOSUD
// Basado en Ley 19.587, Decreto 351/79 y resoluciones SRT complementarias
// (299/11, 905/15, 84/12, 85/12, 900/15, 886/15, 37/10, 295/03).
// BORRADOR para revisión de la Lic. en HyS. Los textos y la normativa se pueden ajustar libremente:
// lo único que NO hay que cambiar una vez que se usa es el "id" de cada ítem.

export const checklistHyS351 = [
  {
    categoria: 'DOCUMENTACIÓN Y LEGAJO:',
    items: [
      { id: 1, texto: 'Se encuentra toda la documentación tanto en carpeta como cargada en el servidor', normativa: 'Criterio interno de la auditoría' },
      { id: 2, texto: 'Contrato de afiliación a la ART vigente y nómina del personal cubierto actualizada', normativa: 'Ley 24.557' },
      { id: 3, texto: 'Relevamiento General de Riesgos Laborales (RGRL) presentado y actualizado', normativa: 'Ley 19.587 - Res. SRT 463/09' },
      { id: 4, texto: 'Programa anual de prevención / plan de mejoras de HyS vigente', normativa: 'Ley 19.587 - Dec. 351/79' },
      { id: 5, texto: 'Mapa o relevamiento de riesgos por puesto de trabajo actualizado', normativa: 'Ley 19.587 - Dec. 351/79' },
      { id: 6, texto: 'Procedimientos de trabajo seguro escritos para las tareas críticas', normativa: 'Ley 19.587 - Dec. 351/79' },
      { id: 7, texto: 'Libro / registro de visitas e indicaciones del Servicio de HyS al día', normativa: 'Res. SRT 905/15' },
    ],
  },
  {
    categoria: 'SERVICIO DE HYS Y MEDICINA DEL TRABAJO',
    items: [
      { id: 8, texto: 'Cuenta con Servicio de Higiene y Seguridad con profesional habilitado y horas asignadas según dotación', normativa: 'Dec. 351/79 - Res. SRT 905/15' },
      { id: 9, texto: 'Cuenta con Servicio de Medicina del Trabajo según dotación', normativa: 'Dec. 351/79 - Res. SRT 905/15' },
      { id: 10, texto: 'Exámenes médicos preocupacionales y periódicos realizados según riesgos', normativa: 'Res. SRT 37/10' },
      { id: 11, texto: 'Botiquín de primeros auxilios completo, señalizado y con control de vencimientos', normativa: 'Dec. 351/79' },
    ],
  },
  {
    categoria: 'CAPACITACIÓN',
    items: [
      { id: 12, texto: 'Existe un plan anual de capacitación de acuerdo a los riesgos del establecimiento', normativa: 'Cap. 21 Dec. 351/79' },
      { id: 13, texto: 'Registros de capacitación firmados por el personal (temario, fecha, duración, instructor)', normativa: 'Cap. 21 Dec. 351/79' },
      { id: 14, texto: 'Capacitación en uso de extintores y plan de evacuación realizada', normativa: 'Cap. 18 y 21 Dec. 351/79' },
      { id: 15, texto: 'Inducción de seguridad al personal ingresante y a contratistas', normativa: 'Cap. 21 Dec. 351/79' },
    ],
  },
  {
    categoria: 'ELEMENTOS DE PROTECCIÓN PERSONAL',
    items: [
      { id: 16, texto: 'Constancias de entrega de EPP completas y firmadas por cada trabajador', normativa: 'Res. SRT 299/11' },
      { id: 17, texto: 'EPP adecuados al riesgo, certificados y en buen estado', normativa: 'Cap. 19 Dec. 351/79 - Res. SRT 299/11' },
      { id: 18, texto: 'El personal utiliza correctamente los EPP en los puestos de trabajo', normativa: 'Cap. 19 Dec. 351/79' },
      { id: 19, texto: 'Protección auditiva en sectores con nivel sonoro superior al admitido', normativa: 'Cap. 13 y 19 Dec. 351/79' },
      { id: 20, texto: 'Protección respiratoria adecuada en sectores con contaminantes', normativa: 'Cap. 9 y 19 Dec. 351/79' },
      { id: 21, texto: 'Ropa de trabajo provista y adecuada a la tarea', normativa: 'Cap. 19 Dec. 351/79' },
    ],
  },
  {
    categoria: 'ORDEN, LIMPIEZA Y SERVICIOS',
    items: [
      { id: 22, texto: 'Orden y limpieza general en sectores productivos', normativa: 'Ley 19.587 - Dec. 351/79' },
      { id: 23, texto: 'Pasillos y circulaciones libres de obstáculos y demarcados', normativa: 'Cap. 5 y 12 Dec. 351/79' },
      { id: 24, texto: 'Sanitarios suficientes según dotación, separados por sexo y en condiciones de higiene', normativa: 'Cap. 5 Dec. 351/79' },
      { id: 25, texto: 'Vestuarios con armarios individuales en condiciones adecuadas', normativa: 'Cap. 5 Dec. 351/79' },
      { id: 26, texto: 'Comedor / lugar de descanso en condiciones de higiene', normativa: 'Cap. 5 Dec. 351/79' },
      { id: 27, texto: 'Provisión de agua potable con análisis fisicoquímico y bacteriológico vigentes', normativa: 'Cap. 6 Dec. 351/79' },
      { id: 28, texto: 'Desagües industriales y residuos gestionados adecuadamente', normativa: 'Cap. 7 Dec. 351/79' },
      { id: 29, texto: 'Pisos, escaleras y barandas en buen estado y sin riesgo de caída', normativa: 'Cap. 5 Dec. 351/79' },
    ],
  },
  {
    categoria: 'PREVENCIÓN Y PROTECCIÓN CONTRA INCENDIO',
    items: [
      { id: 30, texto: 'Estudio de carga de fuego realizado y actualizado', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 31, texto: 'Extintores en cantidad y tipo adecuados al riesgo y a la superficie', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 32, texto: 'Extintores con carga y control vigente, tarjeta y precinto', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 33, texto: 'Extintores señalizados, accesibles y a la altura reglamentaria', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 34, texto: 'Registro del control periódico del estado de los extintores', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 35, texto: 'Medios de escape y salidas de emergencia señalizados, libres y con apertura hacia afuera', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 36, texto: 'Iluminación de emergencia operativa', normativa: 'Cap. 12 y 18 Dec. 351/79' },
      { id: 37, texto: 'Plan de evacuación y planos de evacuación visibles en cada sector', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 38, texto: 'Simulacro de evacuación realizado en el último año', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 39, texto: 'Red de hidrantes / sistemas fijos operativos y con mantenimiento (si corresponde)', normativa: 'Cap. 18 Dec. 351/79' },
      { id: 40, texto: 'Almacenamiento de inflamables en lugar adecuado, ventilado y señalizado', normativa: 'Cap. 18 Dec. 351/79' },
    ],
  },
  {
    categoria: 'INSTALACIONES ELÉCTRICAS',
    items: [
      { id: 41, texto: 'Medición de puesta a tierra y continuidad de las masas vigente', normativa: 'Res. SRT 900/15' },
      { id: 42, texto: 'Tableros con protección diferencial y termomagnética, cerrados y señalizados', normativa: 'Cap. 14 Dec. 351/79' },
      { id: 43, texto: 'Tableros con contratapa, sin partes vivas expuestas', normativa: 'Cap. 14 Dec. 351/79' },
      { id: 44, texto: 'Cables, fichas y prolongaciones en buen estado, sin empalmes precarios', normativa: 'Cap. 14 Dec. 351/79' },
      { id: 45, texto: 'Instalación eléctrica embutida o canalizada según normas', normativa: 'Cap. 14 Dec. 351/79' },
      { id: 46, texto: 'Procedimiento de bloqueo y etiquetado (LOTO) para mantenimiento', normativa: 'Cap. 14 Dec. 351/79' },
      { id: 47, texto: 'Personal que realiza tareas eléctricas capacitado y autorizado', normativa: 'Cap. 14 Dec. 351/79' },
    ],
  },
  {
    categoria: 'MÁQUINAS Y HERRAMIENTAS',
    items: [
      { id: 48, texto: 'Máquinas con protecciones en partes móviles y puntos de atrapamiento', normativa: 'Cap. 15 Dec. 351/79' },
      { id: 49, texto: 'Paradas de emergencia accesibles y operativas', normativa: 'Cap. 15 Dec. 351/79' },
      { id: 50, texto: 'Dispositivos de seguridad / enclavamientos sin anular', normativa: 'Cap. 15 Dec. 351/79' },
      { id: 51, texto: 'Herramientas manuales y eléctricas en buen estado', normativa: 'Cap. 15 Dec. 351/79' },
      { id: 52, texto: 'Registro de mantenimiento preventivo de máquinas', normativa: 'Cap. 15 Dec. 351/79' },
      { id: 53, texto: 'Amoladoras con protector y disco adecuado a las RPM', normativa: 'Cap. 15 Dec. 351/79' },
      { id: 54, texto: 'Equipos de soldadura en buen estado, con pantalla y ventilación adecuada', normativa: 'Cap. 15 y 17 Dec. 351/79' },
    ],
  },
  {
    categoria: 'APARATOS PARA IZAR Y AUTOELEVADORES',
    items: [
      { id: 55, texto: 'Aparatos de izar con carga máxima admisible indicada en forma visible', normativa: 'Cap. 16 Dec. 351/79' },
      { id: 56, texto: 'Inspección y certificación de aparatos de izar y accesorios (eslingas, ganchos, grilletes)', normativa: 'Cap. 16 Dec. 351/79' },
      { id: 57, texto: 'Ganchos con traba de seguridad', normativa: 'Cap. 16 Dec. 351/79' },
      { id: 58, texto: 'Autoelevadores con alarma de retroceso, luces, cinturón y protección del operador', normativa: 'Cap. 16 Dec. 351/79' },
      { id: 59, texto: 'Operadores de autoelevadores y grúas capacitados y habilitados', normativa: 'Cap. 16 y 21 Dec. 351/79' },
      { id: 60, texto: 'Checklist diario de autoelevadores / equipos de izaje', normativa: 'Cap. 16 Dec. 351/79' },
    ],
  },
  {
    categoria: 'ILUMINACIÓN Y COLOR',
    items: [
      { id: 61, texto: 'Medición de iluminación vigente según protocolo', normativa: 'Cap. 12 Dec. 351/79 - Res. SRT 84/12' },
      { id: 62, texto: 'Niveles de iluminación adecuados a la tarea', normativa: 'Cap. 12 Dec. 351/79' },
      { id: 63, texto: 'Luminarias en buen estado y limpias', normativa: 'Cap. 12 Dec. 351/79' },
      { id: 64, texto: 'Señalización de seguridad y colores de cañerías según normas', normativa: 'Cap. 12 Dec. 351/79' },
      { id: 65, texto: 'Demarcación de sectores, pasillos y zonas de riesgo', normativa: 'Cap. 12 Dec. 351/79' },
    ],
  },
  {
    categoria: 'RUIDO Y VIBRACIONES',
    items: [
      { id: 66, texto: 'Medición de ruido vigente según protocolo', normativa: 'Cap. 13 Dec. 351/79 - Res. SRT 85/12' },
      { id: 67, texto: 'Sectores con ruido elevado señalizados con uso obligatorio de protección auditiva', normativa: 'Cap. 13 Dec. 351/79' },
      { id: 68, texto: 'Medidas de control de ruido en la fuente aplicadas cuando corresponde', normativa: 'Cap. 13 Dec. 351/79' },
      { id: 69, texto: 'Evaluación de vibraciones en equipos que lo requieran', normativa: 'Cap. 13 Dec. 351/79 - Res. SRT 295/03' },
    ],
  },
  {
    categoria: 'CONTAMINANTES, VENTILACIÓN Y CARGA TÉRMICA',
    items: [
      { id: 70, texto: 'Mediciones de contaminantes químicos en ambiente vigentes (si corresponde)', normativa: 'Cap. 9 Dec. 351/79 - Res. SRT 295/03' },
      { id: 71, texto: 'Ventilación natural o forzada adecuada en los sectores de trabajo', normativa: 'Cap. 11 Dec. 351/79' },
      { id: 72, texto: 'Extracción localizada en puntos de generación de humos, polvos o vapores', normativa: 'Cap. 9 y 11 Dec. 351/79' },
      { id: 73, texto: 'Evaluación de carga térmica en sectores con fuentes de calor', normativa: 'Cap. 8 Dec. 351/79 - Res. SRT 295/03' },
    ],
  },
  {
    categoria: 'SUSTANCIAS PELIGROSAS Y RECIPIENTES A PRESIÓN',
    items: [
      { id: 74, texto: 'Hojas de seguridad (FDS) de todos los productos químicos disponibles en el sector', normativa: 'Cap. 17 Dec. 351/79' },
      { id: 75, texto: 'Productos químicos rotulados, almacenados según compatibilidad y con contención de derrames', normativa: 'Cap. 17 Dec. 351/79' },
      { id: 76, texto: 'Kit antiderrame disponible y personal capacitado en su uso', normativa: 'Cap. 17 Dec. 351/79' },
      { id: 77, texto: 'Cilindros de gases a presión sujetos, con capuchón y separados llenos / vacíos', normativa: 'Cap. 16 y 17 Dec. 351/79' },
      { id: 78, texto: 'Recipientes a presión (compresores, calderas) con prueba hidráulica y válvulas de seguridad vigentes', normativa: 'Cap. 16 Dec. 351/79' },
    ],
  },
  {
    categoria: 'ERGONOMÍA',
    items: [
      { id: 79, texto: 'Evaluación ergonómica de puestos de trabajo realizada', normativa: 'Res. SRT 886/15' },
      { id: 80, texto: 'Medidas para levantamiento manual de cargas (ayudas mecánicas, límites de peso)', normativa: 'Res. SRT 886/15' },
      { id: 81, texto: 'Puestos de trabajo con posturas y alturas adecuadas', normativa: 'Res. SRT 886/15' },
    ],
  },
  {
    categoria: 'ACCIDENTES Y ESTADÍSTICAS',
    items: [
      { id: 82, texto: 'Registro de accidentes e incidentes al día', normativa: 'Cap. 22 Dec. 351/79' },
      { id: 83, texto: 'Investigación de accidentes con causas y medidas correctivas', normativa: 'Cap. 22 Dec. 351/79' },
      { id: 84, texto: 'Estadísticas de siniestralidad (índices) actualizadas', normativa: 'Cap. 22 Dec. 351/79' },
      { id: 85, texto: 'Seguimiento de las medidas correctivas de auditorías anteriores', normativa: 'Criterio interno de la auditoría' },
    ],
  },
];
