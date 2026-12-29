// PDF de gestión de los informes web (independiente del informe de auditorías de la app).
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { LOGO_TOSUD_BASE64 } from '../data/logoBase64';
import { COLORES_WEB, fechaTexto } from './analisisWeb';

const AZUL = '#1a3a5c';
const NARANJA = '#F4A836';

const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const barra = (v, max, color) => `<div class="barra"><div style="width:${max > 0 ? Math.max(2, Math.round((v / max) * 100)) : 0}%;background:${color}"></div></div>`;

export function armarHtmlWeb({ periodo, filtros, emitidoPor, r, lista }) {
  const hoy = new Date();
  const emitido = `${fechaTexto(hoy)} ${String(hoy.getHours()).padStart(2, '0')}:${String(hoy.getMinutes()).padStart(2, '0')}`;
  const kpi = (n, t, c) => `<td class="kpi"><div class="kn" style="color:${c}">${esc(n)}</div><div class="kt">${esc(t)}</div></td>`;
  const maxTipo = Math.max(1, ...r.porTipo.map((t) => t.total));
  const maxMes = Math.max(1, ...r.porMes.map((m) => m.total));
  const maxColor = Math.max(1, ...Object.values(r.hys.porColor));
  const maxCat = Math.max(1, ...r.hys.categorias.map((c) => c.veces));

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { margin: 16mm 14mm; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: Arial, Helvetica, sans-serif; color:#222; font-size:11px; }
    .cab { display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid ${NARANJA}; padding-bottom:8px; margin-bottom:12px; }
    .cab img { height:40px; }
    h1 { color:${AZUL}; font-size:20px; margin:0; }
    h2 { color:${AZUL}; font-size:15px; margin:18px 0 6px; border-left:4px solid ${NARANJA}; padding-left:6px; page-break-after:avoid; }
    .meta { font-size:10.5px; color:#444; line-height:1.5; }
    table { width:100%; border-collapse:collapse; margin-bottom:6px; }
    th { background:${AZUL}; color:#fff; text-align:left; padding:5px; font-size:10px; }
    td { padding:4px 5px; border-bottom:1px solid #e3e3e3; vertical-align:top; }
    tr { page-break-inside:avoid; }
    tr:nth-child(even) td { background:#f6f8fa; }
    .num { text-align:center; font-weight:bold; }
    .peq { font-size:9.5px; color:#555; }
    .grave { font-size:9px; color:#fff; background:#E30613; padding:0 4px; border-radius:3px; }
    .kpis td { border:none; background:none !important; }
    .kpi { text-align:center; border:1px solid #ddd !important; border-radius:6px; padding:8px; }
    .kn { font-size:20px; font-weight:bold; } .kt { font-size:9.5px; color:#666; }
    .barra { background:#eee; height:10px; border-radius:3px; overflow:hidden; display:flex; } .barra div { height:100%; }
    .bt td { border:none; padding:2px 4px; background:none !important; }
    .nom { width:34%; font-size:10px; }
    .nota { font-size:9.5px; color:#777; background:#f4f4f4; padding:6px; border-radius:4px; margin-top:6px; }
    .pie { margin-top:20px; font-size:9px; color:#999; text-align:center; border-top:1px solid #ddd; padding-top:6px; }
  </style></head><body>
  <div class="cab">
    <div>
      <h1>Informes web · Estadísticas</h1>
      <div class="meta">
        <b>Período:</b> ${esc(periodo)}<br>
        <b>Tipo:</b> ${esc(filtros.tipo)} · <b>Empresa:</b> ${esc(filtros.empresa)} · <b>Autor:</b> ${esc(filtros.autor)}<br>
        <b>Emitido:</b> ${emitido} · <b>Por:</b> ${esc(emitidoPor)}
      </div>
    </div>
    <img src="data:image/png;base64,${LOGO_TOSUD_BASE64}" />
  </div>

  <h2>Resumen</h2>
  <table class="kpis"><tr>
    ${kpi(r.informes, 'Informes', AZUL)}${kpi(r.obras, 'Obras', AZUL)}${kpi(r.autores, 'Personas', AZUL)}${kpi(r.empresas, 'Empresas', AZUL)}
  </tr></table>
  <table class="bt">${r.porTipo.map((t) => `<tr><td class="nom">${esc(t.nombre)}</td><td>${barra(t.total, maxTipo, t.color)}</td><td class="num" style="width:8%">${t.total}</td></tr>`).join('')}</table>
  ${r.porMes.length > 1 ? `<p class="peq"><b>Informes por mes</b></p><table class="bt">${r.porMes.map((m) => `<tr><td class="nom">${esc(m.nombre)}</td><td>${barra(m.total, maxMes, NARANJA)}</td><td class="num" style="width:8%">${m.total}</td></tr>`).join('')}</table>` : ''}

  <h2>Por empresa</h2>
  <table><tr><th>Empresa</th><th style="width:15%">Informes</th><th style="width:15%">Obras</th></tr>
  ${r.porEmpresa.map((e) => `<tr><td>${esc(e.nombre)}</td><td class="num">${e.total}</td><td class="num">${e.obras}</td></tr>`).join('')}</table>

  <h2>Por persona</h2>
  <table><tr><th>Persona</th><th>Empresa</th><th style="width:12%">Informes</th><th style="width:16%">Último</th></tr>
  ${r.porAutor.map((a) => `<tr><td>${esc(a.nombre)}</td><td class="peq">${esc(a.empresa)}</td><td class="num">${a.total}</td><td class="num">${fechaTexto(a.ultima)}</td></tr>`).join('')}</table>

  ${r.hys.informes ? `
  <h2>HyS · Quincenal, mensual y subcontratistas</h2>
  <p class="peq">${r.hys.informes} informe(s) · ${r.hys.hallazgos} hallazgo(s)</p>
  <table class="bt">${Object.keys(COLORES_WEB).map((k) => `<tr><td class="nom">${COLORES_WEB[k].nombre}</td><td>${barra(r.hys.porColor[k], maxColor, COLORES_WEB[k].hex)}</td><td class="num" style="width:8%">${r.hys.porColor[k]}</td></tr>`).join('')}</table>
  ${r.hys.categorias.length ? `<p class="peq"><b>Desvíos por categoría</b></p><table class="bt">${r.hys.categorias.map((c) => `<tr><td class="nom">${esc(c.nombre)}</td><td>${barra(c.veces, maxCat, '#E30613')}</td><td class="num" style="width:8%">${c.veces}</td></tr>`).join('')}</table>` : ''}
  ${r.hys.top.length ? `<p class="peq"><b>Desvíos que más se repiten</b></p>
  <table><tr><th style="width:4%">#</th><th>Desvío</th><th style="width:24%">Normativa</th><th style="width:9%">Veces</th><th style="width:9%">Obras</th></tr>
  ${r.hys.top.map((d, i) => `<tr><td class="num">${i + 1}</td><td>${esc(d.texto)}${d.graves ? ` <span class="grave">${d.graves} grave(s)</span>` : ''}</td><td class="peq">${esc(d.normativa)}</td><td class="num">${d.veces}</td><td class="num">${d.obras}</td></tr>`).join('')}</table>` : ''}` : ''}

  ${r.mant5s.informes ? `
  <h2>5S · Mantenimiento mensual</h2>
  <p class="peq">${r.mant5s.informes} informe(s) · ${r.mant5s.fotos} foto(s) · ${r.mant5s.bien} bien · ${r.mant5s.mejorar} a mejorar</p>
  <table><tr><th>S</th><th style="width:14%">Bien</th><th style="width:14%">A mejorar</th><th style="width:30%">% a mejorar</th></tr>
  ${r.mant5s.porS.map((s) => { const t = s.bien + s.mejorar; const p = t ? Math.round((s.mejorar / t) * 100) : 0;
    return `<tr><td><b style="color:${s.hex}">${s.num}</b> ${s.n} · ${s.es}</td><td class="num">${s.bien}</td><td class="num">${s.mejorar}</td><td>${t ? barra(p, 100, '#F57C00') + `<span class="peq">${p}%</span>` : '<span class="peq">sin fotos</span>'}</td></tr>`; }).join('')}</table>` : ''}

  ${r.maq.informes ? `
  <h2>Máquinas y herramientas</h2>
  <p class="peq">${r.maq.informes} informe(s) · ${r.maq.equipos} máquina(s) · ${r.maq.ok} en condiciones · ${r.maq.obs} con observaciones · ${r.maq.fuera} fuera de servicio</p>
  <table><tr><th>Máquina / herramienta</th><th style="width:13%">Revisadas</th><th style="width:15%">En condiciones</th><th style="width:16%">Con observ.</th><th style="width:15%">Fuera de serv.</th></tr>
  ${r.maq.top.map((e) => `<tr><td>${esc(e.nombre)}</td><td class="num">${e.total}</td><td class="num">${e.ok}</td><td class="num">${e.obs}</td><td class="num" style="color:#E30613">${e.fuera}</td></tr>`).join('')}</table>` : ''}

  ${r.nueva5s.informes ? `
  <h2>5S · Nueva implementación</h2>
  <p class="peq">${r.nueva5s.informes} informe(s). Avance promedio de cada S (pañol y obra).</p>
  <table><tr><th>S</th><th style="width:34%">Avance promedio</th><th style="width:11%">Logrado</th><th style="width:12%">En proceso</th><th style="width:11%">Pendiente</th></tr>
  ${r.nueva5s.porS.map((s) => `<tr><td><b style="color:${s.hex}">${s.num}</b> ${s.n} · ${s.es}</td><td>${s.prom == null ? '<span class="peq">-</span>' : barra(s.prom, 100, s.hex) + `<span class="peq">${s.prom}%</span>`}</td><td class="num">${s.logrado}</td><td class="num">${s.proceso}</td><td class="num">${s.pendiente}</td></tr>`).join('')}</table>` : ''}

  <h2>Listado de informes</h2>
  ${lista.length ? `<table><tr><th style="width:12%">Fecha</th><th style="width:15%">Tipo</th><th>Obra</th><th style="width:20%">Persona</th><th style="width:17%">Empresa</th><th style="width:7%">Ítems</th></tr>
  ${lista.map((x) => `<tr><td>${fechaTexto(x.fecha)}</td><td class="peq">${esc(x.tipoNombre)}</td><td>${esc(x.obra)}</td><td>${esc(x.autor)}</td><td class="peq">${esc(x.empresa)}</td><td class="num">${x.hallazgos.length}</td></tr>`).join('')}</table>` : '<p>No hay informes en este período.</p>'}
  <div class="nota">Datos enviados desde la página de informes web al descargar cada PDF (sin fotos). Si un informe se mandó más de una vez, se cuenta el último.</div>
  <div class="pie">Generado con AppHyS · TOSUD</div>
  </body></html>`;
}

export async function descargarInformeWebPdf(datos, nombreArchivo) {
  const { uri } = await Print.printToFileAsync({ html: armarHtmlWeb(datos) });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite compartir archivos.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: nombreArchivo || 'Informes web', UTI: 'com.adobe.pdf' });
  return uri;
}
