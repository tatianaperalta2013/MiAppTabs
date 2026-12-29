// Estadísticas de los informes hechos desde la página web (colección "informesWeb" de Firestore).
// Es independiente de las auditorías de la app.

export const TIPOS_WEB = {
  quincenal: { nombre: 'Informe quincenal', corto: 'Quincenal', color: '#378ADD' },
  mensual: { nombre: 'Reporte mensual', corto: 'Mensual', color: '#9B59B6' },
  sub: { nombre: 'Informe para subcontratista', corto: 'Subcontratista', color: '#C0392B' },
  nueva5s: { nombre: '5S · Nueva implementación', corto: '5S Implem.', color: '#1ABC9C' },
  mant5s: { nombre: '5S · Mantenimiento mensual', corto: '5S Mensual', color: '#F4A836' },
  maq: { nombre: 'Máquinas y herramientas', corto: 'Máquinas', color: '#7F8C8D' },
};

export const COLORES_WEB = {
  rojo: { nombre: 'Grave', hex: '#E30613' },
  naranja: { nombre: 'Insegura reiterada', hex: '#FF7A00' },
  amarillo: { nombre: 'Insegura', hex: '#FFD600' },
  verde: { nombre: 'Segura', hex: '#00C853' },
};

export const S_WEB = [
  { num: '1S', n: 'Seiri', es: 'Clasificar', hex: '#E30613' },
  { num: '2S', n: 'Seiton', es: 'Ordenar', hex: '#F57C00' },
  { num: '3S', n: 'Seiso', es: 'Limpiar', hex: '#F9A825' },
  { num: '4S', n: 'Seiketsu', es: 'Estandarizar', hex: '#43A047' },
  { num: '5S', n: 'Shitsuke', es: 'Disciplina', hex: '#1E88E5' },
];

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function nombrePropio(t) {
  return String(t || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/(^|\s)\S/g, (l) => l.toUpperCase());
}
const norm = (t) => String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');

export function parsearFecha(texto) {
  if (!texto) return null;
  const p = String(texto).trim().split(/[\/\-\.]/);
  if (p.length !== 3) return null;
  let [d, m, a] = p.map((x) => parseInt(x, 10));
  if (a < 100) a += 2000;
  const f = new Date(a, m - 1, d);
  if (isNaN(f.getTime()) || f.getDate() !== d) return null;
  return f;
}
const aDate = (ts) => {
  if (!ts) return null;
  if (ts.toDate) return ts.toDate();
  if (ts instanceof Date) return ts;
  if (typeof ts === 'string' || typeof ts === 'number') { const d = new Date(ts); return isNaN(d) ? null : d; }
  return null;
};
export const fechaTexto = (d) => (d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '-');
export const claveMes = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const nombreMes = (k) => { const [a, m] = k.split('-'); return `${MESES[parseInt(m, 10) - 1]} ${a}`; };

// Documentos de Firestore -> lista limpia (sin repetidos: si un informe se mandó dos veces, queda el último)
export function mapearInformes(docs) {
  const porId = {};
  docs.forEach(({ id, data }) => {
    const w = data || {};
    const creado = aDate(w.creadoEn);
    const fecha = parsearFecha(w.fecha) || creado;
    if (!fecha) return;
    const item = {
      id,
      informeId: w.informeId || id,
      tipo: TIPOS_WEB[w.tipoInforme] ? w.tipoInforme : 'quincenal',
      empresa: String(w.empresa || '').trim().replace(/\s+/g, ' ') || 'Sin empresa',
      obra: String(w.obra || '').trim() || 'Sin obra',
      autor: nombrePropio(w.autor) || 'Sin nombre',
      periodo: w.periodo || '',
      fecha,
      creado: creado || fecha,
      hallazgos: Array.isArray(w.hallazgos) ? w.hallazgos : [],
    };
    const previo = porId[item.informeId];
    if (!previo || item.creado > previo.creado) porId[item.informeId] = item;
  });
  const lista = Object.values(porId).sort((a, b) => b.fecha - a.fecha || b.creado - a.creado);
  // la misma empresa escrita distinto ("tosud", "TOSUD") se junta y se muestra como en el informe más nuevo
  const nombreEmpresa = {};
  lista.forEach((x) => { const k = norm(x.empresa); if (!nombreEmpresa[k]) nombreEmpresa[k] = x.empresa; });
  lista.forEach((x) => { x.empresa = nombreEmpresa[norm(x.empresa)]; });
  return lista;
}

export function filtrarInformes(lista, f) {
  return lista.filter((x) => {
    if (f.tipo && f.tipo !== 'todos' && x.tipo !== f.tipo) return false;
    if (f.empresa && f.empresa !== 'todas' && x.empresa !== f.empresa) return false;
    if (f.autor && f.autor !== 'todos' && x.autor !== f.autor) return false;
    if (f.modo === 'mes' && f.mes && claveMes(x.fecha) !== f.mes) return false;
    if (f.modo === 'rango') {
      if (f.desde && x.fecha < f.desde) return false;
      if (f.hasta && x.fecha > f.hasta) return false;
    }
    return true;
  });
}

const sIndice = (categoria) => {
  const m = String(categoria || '').match(/([1-5])S/);
  return m ? parseInt(m[1], 10) - 1 : -1;
};

export function analizarWeb(lista) {
  const r = {
    informes: lista.length,
    obras: new Set(lista.map((x) => norm(x.obra))).size,
    autores: new Set(lista.map((x) => x.autor)).size,
    empresas: new Set(lista.map((x) => x.empresa)).size,
    porTipo: Object.keys(TIPOS_WEB).map((k) => ({ k, ...TIPOS_WEB[k], total: lista.filter((x) => x.tipo === k).length })),
    porEmpresa: [],
    porAutor: [],
    porMes: [],
    hys: { informes: 0, hallazgos: 0, porColor: { rojo: 0, naranja: 0, amarillo: 0, verde: 0 }, top: [], categorias: [] },
    mant5s: { informes: 0, fotos: 0, bien: 0, mejorar: 0, porS: S_WEB.map((s) => ({ ...s, bien: 0, mejorar: 0 })) },
    maq: { informes: 0, equipos: 0, ok: 0, obs: 0, fuera: 0, top: [] },
    nueva5s: { informes: 0, porS: S_WEB.map((s) => ({ ...s, suma: 0, cant: 0, logrado: 0, proceso: 0, pendiente: 0, prom: null })) },
  };

  // por empresa / autor / mes
  const emp = {}, aut = {}, mes = {};
  lista.forEach((x) => {
    emp[x.empresa] = emp[x.empresa] || { nombre: x.empresa, total: 0, obras: new Set() };
    emp[x.empresa].total++; emp[x.empresa].obras.add(norm(x.obra));
    const ka = x.autor + '|' + x.empresa;
    aut[ka] = aut[ka] || { nombre: x.autor, empresa: x.empresa, total: 0, ultima: x.fecha, tipos: {} };
    aut[ka].total++; aut[ka].tipos[x.tipo] = (aut[ka].tipos[x.tipo] || 0) + 1;
    if (x.fecha > aut[ka].ultima) aut[ka].ultima = x.fecha;
    const km = claveMes(x.fecha); mes[km] = (mes[km] || 0) + 1;
  });
  r.porEmpresa = Object.values(emp).map((e) => ({ nombre: e.nombre, total: e.total, obras: e.obras.size })).sort((a, b) => b.total - a.total);
  r.porAutor = Object.values(aut).sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
  r.porMes = Object.keys(mes).sort().map((k) => ({ k, nombre: nombreMes(k), total: mes[k] }));

  // HyS (quincenal + mensual)
  const desvios = {}, cats = {};
  lista.filter((x) => x.tipo === 'quincenal' || x.tipo === 'mensual' || x.tipo === 'sub').forEach((x) => {
    r.hys.informes++;
    x.hallazgos.forEach((h) => {
      r.hys.hallazgos++;
      const c = COLORES_WEB[h.color] ? h.color : 'amarillo';
      r.hys.porColor[c]++;
      if (c === 'verde') return;
      const k = norm(h.texto);
      if (!k) return;
      desvios[k] = desvios[k] || { texto: String(h.texto).trim(), normativa: h.normativa || '', categoria: h.categoria || '', veces: 0, graves: 0, obras: new Set() };
      desvios[k].veces++; if (c === 'rojo') desvios[k].graves++; desvios[k].obras.add(norm(x.obra));
      const kc = (h.categoria || 'Sin categoría').trim();
      cats[kc] = (cats[kc] || 0) + 1;
    });
  });
  r.hys.top = Object.values(desvios).map((d) => ({ ...d, obras: d.obras.size })).sort((a, b) => b.veces - a.veces || b.graves - a.graves).slice(0, 15);
  r.hys.categorias = Object.keys(cats).map((n) => ({ nombre: n, veces: cats[n] })).sort((a, b) => b.veces - a.veces).slice(0, 8);

  // 5S mensual: cada hallazgo es una foto, con su S y Bien / A mejorar
  lista.filter((x) => x.tipo === 'mant5s').forEach((x) => {
    r.mant5s.informes++;
    x.hallazgos.forEach((h) => {
      r.mant5s.fotos++;
      const ok = h.color === 'verde';
      if (ok) r.mant5s.bien++; else r.mant5s.mejorar++;
      const i = sIndice(h.categoria);
      if (i >= 0) { if (ok) r.mant5s.porS[i].bien++; else r.mant5s.porS[i].mejorar++; }
    });
  });

  // 5S implementación: cada hallazgo es una S de un sector, con "(xx%)" en el comentario
  lista.filter((x) => x.tipo === 'nueva5s').forEach((x) => {
    r.nueva5s.informes++;
    x.hallazgos.forEach((h) => {
      const i = sIndice(h.categoria);
      if (i < 0) return;
      const s = r.nueva5s.porS[i];
      const m = String(h.comentario || '').match(/\((\d{1,3})%\)/);
      if (m) { s.suma += parseInt(m[1], 10); s.cant++; }
      if (h.color === 'verde') s.logrado++; else if (h.color === 'rojo') s.pendiente++; else s.proceso++;
    });
  });
  r.nueva5s.porS.forEach((s) => { s.prom = s.cant ? Math.round(s.suma / s.cant) : null; });

  // Máquinas y herramientas: cada hallazgo es una máquina (categoria = "Equipo · N°"), verde / amarillo / rojo
  const eqs = {};
  lista.filter((x) => x.tipo === 'maq').forEach((x) => {
    r.maq.informes++;
    x.hallazgos.forEach((h) => {
      r.maq.equipos++;
      const k = h.color === 'verde' ? 'ok' : h.color === 'rojo' ? 'fuera' : 'obs';
      r.maq[k]++;
      const nombre = nombrePropio(String(h.categoria || '').split('·')[0]) || 'Sin nombre';
      eqs[nombre] = eqs[nombre] || { nombre, total: 0, ok: 0, obs: 0, fuera: 0 };
      eqs[nombre].total++; eqs[nombre][k]++;
    });
  });
  r.maq.top = Object.values(eqs).sort((a, b) => (b.fuera + b.obs) - (a.fuera + a.obs) || b.total - a.total).slice(0, 12);

  return r;
}
