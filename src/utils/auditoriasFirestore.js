import {
  collection, doc, setDoc, updateDoc, deleteDoc, query,
  where, getDocs, serverTimestamp, orderBy, limit
} from 'firebase/firestore';
import { db, auth, storage } from '../config/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

export function normalizarTexto(texto) {
  return (texto || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function buscarAuditoriaEnProgreso(tipo) {
  const uid = auth.currentUser.uid;
  const q = query(
    collection(db, 'auditorias'),
    where('userId', '==', uid),
    where('tipo', '==', tipo),
    where('estado', '==', 'en_progreso'),
    orderBy('actualizadoEn', 'desc'),
    limit(1)
  );
  const resultado = await getDocs(q);
  if (resultado.empty) return null;
  const docEncontrado = resultado.docs[0];
  return { id: docEncontrado.id, ...docEncontrado.data() };
}

export async function crearAuditoriaEnProgreso(tipo, obra, fecha) {
  const uid = auth.currentUser.uid;
  const nuevoId = doc(collection(db, 'auditorias')).id;
  await setDoc(doc(db, 'auditorias', nuevoId), {
    userId: uid,
    empresaId: 'tosud',
    tipo: tipo,
    obra: obra,
    obraNormalizada: normalizarTexto(obra),
    fecha: fecha,
    estado: 'en_progreso',
    checklist: {},
    puntaje: 100,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  });
  return nuevoId;
}

export async function actualizarProgresoAuditoria(auditoriaId, checklist, puntaje) {
  await updateDoc(doc(db, 'auditorias', auditoriaId), {
    checklist: checklist,
    puntaje: puntaje,
    actualizadoEn: serverTimestamp(),
  });
}

export async function marcarAuditoriaCompleta(auditoriaId, puntaje) {
  await updateDoc(doc(db, 'auditorias', auditoriaId), {
    estado: 'completa',
    puntaje: puntaje,
    actualizadoEn: serverTimestamp(),
  });
}

export async function buscarUltimaAuditoriaCompletaPorObra(tipo, obra) {
  const uid = auth.currentUser.uid;
  const obraNorm = normalizarTexto(obra);
  if (!obraNorm) return null;
  const q = query(
    collection(db, 'auditorias'),
    where('userId', '==', uid),
    where('tipo', '==', tipo),
    where('obraNormalizada', '==', obraNorm),
    where('estado', '==', 'completa'),
    orderBy('actualizadoEn', 'desc'),
    limit(1)
  );
  const resultado = await getDocs(q);
  if (resultado.empty) return null;
  const docEncontrado = resultado.docs[0];
  return { id: docEncontrado.id, ...docEncontrado.data() };
}

export async function actualizarProgreso5S(auditoriaId, estadoItems, puntaje) {
  await updateDoc(doc(db, 'auditorias', auditoriaId), {
    estadoItems: estadoItems,
    puntaje: puntaje,
    actualizadoEn: serverTimestamp(),
  });
}

export async function actualizarProgresoFotografico(auditoriaId, hallazgos) {
  await updateDoc(doc(db, 'auditorias', auditoriaId), {
    hallazgos: hallazgos,
    cantidadHallazgos: hallazgos.length,
    actualizadoEn: serverTimestamp(),
  });
}

export async function marcarFotograficoCompleto(auditoriaId, cantidadHallazgos) {
  await updateDoc(doc(db, 'auditorias', auditoriaId), {
    estado: 'completa',
    cantidadHallazgos: cantidadHallazgos,
    actualizadoEn: serverTimestamp(),
  });
}

export async function subirPdfYGuardarUrl(auditoriaId, tipo, uri) {
  const uid = auth.currentUser.uid;
  const respuesta = await fetch(uri);
  const blob = await respuesta.blob();
  const nombreArchivo = `${tipo}_${auditoriaId}.pdf`;
  const storageRef = ref(storage, `pdfs/${uid}/${nombreArchivo}`);
  await uploadBytes(storageRef, blob);
  const url = await getDownloadURL(storageRef);
  await updateDoc(doc(db, 'auditorias', auditoriaId), {
    pdfUrl: url,
    actualizadoEn: serverTimestamp(),
  });
  return url;
}

// Elimina una auditoría SIN TERMINAR. Las completas no se pueden borrar desde la app.
export async function eliminarAuditoriaSinTerminar(auditoria) {
  if (!auditoria || auditoria.estado === 'completa') {
    throw new Error('Solo se pueden eliminar auditorías sin terminar');
  }
  await deleteDoc(doc(db, 'auditorias', auditoria.id));
}
