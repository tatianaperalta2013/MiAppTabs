// Análisis de falencias: qué ítems fallan más seguido en HyS, 5S y en los hallazgos fotográficos.
import { checklistHyS } from '../data/checklistHyS';
import { checklist5S } from '../data/checklist5S';
import { checklistHyS351 } from '../data/checklistHyS351';

// Mapas id -> datos del ítem, armados una sola vez
function mapaHyS(checklist) {
  const mapa = {};
  checklist.forEach((cat) => {
    cat.items.forEach((item) => {
      mapa[item.id] = { texto: item.texto, normativa: item.normativa || '', categoria: cat.categoria };
    });
  });
  return mapa;
}
const ITEMS_HYS = mapaHyS(checklistHyS);
const ITEMS_HYS351 = mapaHyS(checklistHyS351);

const ITEMS_5S = {};
checklist5S.forEach((cat) => {
  cat.subsecciones.forEach((sub) => {
    sub.items.forEach((item) => {
      ITEMS_5S[item.id] = { texto: item.texto, categoria: cat.categoria, subseccion: sub.nombre };
    });
  });
});

const SEVERIDAD = { 2: 'Leve', 6: 'Media', 10: 'Grave' };

function limpiarCategoria(c) {
  return (c || 'Sin categoría').replace(/:\s*$/, '').trim();
}

function ordenarYCortar(obj, max) {
  return Object.values(obj)
    .filter((x) => x.veces > 0)
    .sort((a, b) => b.veces - a.veces || (b.porcentaje || 0) - (a.porcentaje || 0))
    .slice(0, max);
}

function aListaCategorias(obj) {
  return Object.entries(obj)
    .map(([nombre, veces]) => ({ nombre, veces }))
    .sort((a, b) => b.veces - a.veces)
    .slice(0, 8);
}

// Analiza una lista de auditorías HyS (cualquier variante) contra su mapa de ítems
function analizarHyS(lista, mapaItems, max) {
  const items = {};
  const cats = {};
  const severidad = { Leve: 0, Media: 0, Grave: 0 };
  lista.forEach((a) => {
    const checklist = a.checklist || {};
    Object.keys(mapaItems).forEach((id) => {
      const it = checklist[id];
      if (!it || it.na) return;
      const info = mapaItems[id];
      if (!items[id]) {
        items[id] = { id, texto: info.texto, normativa: info.normativa, categoria: limpiarCategoria(info.categoria), veces: 0, evaluadas: 0, graves: 0 };
      }
      items[id].evaluadas++;
      if (it.cumple === false) {
        items[id].veces++;
        const sev = SEVERIDAD[Math.abs(it.descuento || 2)] || 'Leve';
        severidad[sev]++;
        if (sev === 'Grave') items[id].graves++;
        const c = limpiarCategoria(info.categoria);
        cats[c] = (cats[c] || 0) + 1;
      }
    });
  });
  Object.values(items).forEach((x) => {
    x.porcentaje = x.evaluadas ? Math.round((x.veces / x.evaluadas) * 100) : 0;
  });
  return { top: ordenarYCortar(items, max), categorias: aListaCategorias(cats), severidad };
}

// Hallazgos de informes fotográficos (app o web): qué se repite más
function analizarFotos(lista, max) {
  const items = {};
  const cats = {};
  lista.forEach((a) => {
    const vistos = new Set();
    (Array.isArray(a.hallazgos) ? a.hallazgos : []).forEach((h) => {
      if (h.color === 'verde') return;
      const clave = (h.texto || '').trim().toLowerCase();
      if (!clave) return;
      if (!items[clave]) {
        items[clave] = { id: clave, texto: h.texto, normativa: h.normativa || '', categoria: limpiarCategoria(h.categoria), veces: 0, enInformes: 0, graves: 0 };
      }
      items[clave].veces++;
      if (h.color === 'rojo') items[clave].graves++;
      if (!vistos.has(clave)) { items[clave].enInformes++; vistos.add(clave); }
      const c = limpiarCategoria(h.categoria);
      cats[c] = (cats[c] || 0) + 1;
    });
  });
  Object.values(items).forEach((x) => {
    x.porcentaje = lista.length ? Math.round((x.enInformes / lista.length) * 100) : 0;
  });
  return { top: ordenarYCortar(items, max), categorias: aListaCategorias(cats) };
}

// auditorias: lista ya filtrada (solo completas, sin repetidas, del período elegido)
export function analizarFalencias(auditorias, max = 10) {
  const hys = auditorias.filter((a) => a.tipo === 'hys');
  const h351 = auditorias.filter((a) => a.tipo === 'hys351');
  const s5 = auditorias.filter((a) => a.tipo === '5s');
  const foto = auditorias.filter((a) => a.tipo === 'fotografico');
  const web = auditorias.filter((a) => a.tipo === 'web');

  // ---------- HyS (911/96) y HyS Industria (351/79): mismo sistema ----------
  const analisisHyS = analizarHyS(hys, ITEMS_HYS, max);
  const analisis351 = analizarHyS(h351, ITEMS_HYS351, max);

  // ---------- 5S ----------
  const items5S = {};
  const cat5S = {};
  s5.forEach((a) => {
    const lista = a.estadoItems || {};
    Object.keys(ITEMS_5S).forEach((id) => {
      const v = lista[id];
      if (v === undefined || v === 'na') return;
      const info = ITEMS_5S[id];
      if (!items5S[id]) {
        items5S[id] = { id, texto: info.texto, normativa: info.subseccion || '', categoria: info.categoria, veces: 0, evaluadas: 0 };
      }
      items5S[id].evaluadas++;
      if (v === false) {
        items5S[id].veces++;
        cat5S[info.categoria] = (cat5S[info.categoria] || 0) + 1;
      }
    });
  });
  Object.values(items5S).forEach((x) => {
    x.porcentaje = x.evaluadas ? Math.round((x.veces / x.evaluadas) * 100) : 0;
  });

  // ---------- Fotográfico y web (se excluyen las condiciones seguras/verdes) ----------
  const analisisFoto = analizarFotos(foto, max);
  const analisisWeb = analizarFotos(web, max);

  const aLista = (obj) =>
    Object.entries(obj)
      .map(([nombre, veces]) => ({ nombre, veces }))
      .sort((a, b) => b.veces - a.veces)
      .slice(0, 8);

  return {
    cantidades: { hys: hys.length, h351: h351.length, s5: s5.length, foto: foto.length, web: web.length },
    hys: analisisHyS,
    h351: analisis351,
    s5: { top: ordenarYCortar(items5S, max), categorias: aLista(cat5S) },
    foto: analisisFoto,
    web: analisisWeb,
  };
}
