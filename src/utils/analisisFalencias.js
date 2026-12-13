// Análisis de falencias: qué ítems fallan más seguido en HyS, 5S y en los hallazgos fotográficos.
import { checklistHyS } from '../data/checklistHyS';
import { checklist5S } from '../data/checklist5S';

// Mapas id -> datos del ítem, armados una sola vez
const ITEMS_HYS = {};
checklistHyS.forEach((cat) => {
  cat.items.forEach((item) => {
    ITEMS_HYS[item.id] = { texto: item.texto, normativa: item.normativa || '', categoria: cat.categoria };
  });
});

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

// auditorias: lista ya filtrada (solo completas, sin repetidas, del período elegido)
export function analizarFalencias(auditorias, max = 10) {
  const hys = auditorias.filter((a) => a.tipo === 'hys');
  const s5 = auditorias.filter((a) => a.tipo === '5s');
  const foto = auditorias.filter((a) => a.tipo === 'fotografico');

  // ---------- HyS ----------
  const itemsHyS = {};
  const catHyS = {};
  const severidadHyS = { Leve: 0, Media: 0, Grave: 0 };
  hys.forEach((a) => {
    const lista = a.checklist || {};
    Object.keys(ITEMS_HYS).forEach((id) => {
      const it = lista[id];
      if (!it || it.na) return;
      const info = ITEMS_HYS[id];
      if (!itemsHyS[id]) {
        itemsHyS[id] = { id, texto: info.texto, normativa: info.normativa, categoria: limpiarCategoria(info.categoria), veces: 0, evaluadas: 0, graves: 0 };
      }
      itemsHyS[id].evaluadas++;
      if (it.cumple === false) {
        itemsHyS[id].veces++;
        const sev = SEVERIDAD[Math.abs(it.descuento || 2)] || 'Leve';
        severidadHyS[sev]++;
        if (sev === 'Grave') itemsHyS[id].graves++;
        const c = limpiarCategoria(info.categoria);
        catHyS[c] = (catHyS[c] || 0) + 1;
      }
    });
  });
  Object.values(itemsHyS).forEach((x) => {
    x.porcentaje = x.evaluadas ? Math.round((x.veces / x.evaluadas) * 100) : 0;
  });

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

  // ---------- Fotográfico (se excluyen las condiciones seguras/verdes) ----------
  const itemsFoto = {};
  const catFoto = {};
  foto.forEach((a) => {
    const vistosEnEsta = new Set();
    (Array.isArray(a.hallazgos) ? a.hallazgos : []).forEach((h) => {
      if (h.color === 'verde') return;
      const clave = (h.texto || '').trim().toLowerCase();
      if (!clave) return;
      if (!itemsFoto[clave]) {
        itemsFoto[clave] = {
          id: clave,
          texto: h.texto,
          normativa: h.normativa || '',
          categoria: limpiarCategoria(h.categoria),
          veces: 0,
          enInformes: 0,
          graves: 0,
        };
      }
      itemsFoto[clave].veces++;
      if (h.color === 'rojo') itemsFoto[clave].graves++;
      if (!vistosEnEsta.has(clave)) {
        itemsFoto[clave].enInformes++;
        vistosEnEsta.add(clave);
      }
      const c = limpiarCategoria(h.categoria);
      catFoto[c] = (catFoto[c] || 0) + 1;
    });
  });
  Object.values(itemsFoto).forEach((x) => {
    x.porcentaje = foto.length ? Math.round((x.enInformes / foto.length) * 100) : 0;
  });

  const aLista = (obj) =>
    Object.entries(obj)
      .map(([nombre, veces]) => ({ nombre, veces }))
      .sort((a, b) => b.veces - a.veces)
      .slice(0, 8);

  return {
    cantidades: { hys: hys.length, s5: s5.length, foto: foto.length },
    hys: { top: ordenarYCortar(itemsHyS, max), categorias: aLista(catHyS), severidad: severidadHyS },
    s5: { top: ordenarYCortar(items5S, max), categorias: aLista(cat5S) },
    foto: { top: ordenarYCortar(itemsFoto, max), categorias: aLista(catFoto) },
  };
}
