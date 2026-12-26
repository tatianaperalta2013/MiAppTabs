// Arma el HTML del informe de gestión y lo convierte en PDF para descargar / compartir.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { LOGO_TOSUD_BASE64 } from '../data/logoBase64';

const AZUL = '#1a3a5c';
const NARANJA = '#F4A836';

function esc(t) {
  return String(t == null ? '' : t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colorPuntaje(p) {
  if (p == null) return '#888';
  if (p < 50) return '#E30613';
  if (p < 80) return '#E08A00';
  return '#2E9E3E';
}

function barra(valor, maximo, color) {
  const pct = maximo > 0 ? Math.max(2, Math.round((valor / maximo) * 100)) : 0;
  return `<div class="barra"><div style="width:${pct}%;background:${color}"></div></div>`;
}

function tablaFalencias(titulo, datos, etiquetaPct, colorBarra) {
  if (!datos.top.length) return '';
  const maxCat = Math.max(1, ...datos.categorias.map((c) => c.veces));
  return `
    <h3>${esc(titulo)}</h3>
    ${datos.categorias.length ? `
      <p class="sub">Incumplimientos por categoría</p>
      <table class="cats">
        ${datos.categorias.map((c) => `
          <tr><td class="cnom">${esc(c.nombre)}</td><td>${barra(c.veces, maxCat, colorBarra)}</td><td class="num">${c.veces}</td></tr>
        `).join('')}
      </table>` : ''}
    <p class="sub">Ítems que más se repiten</p>
    <table>
      <tr><th style="width:4%">#</th><th>Ítem</th><th style="width:20%">Normativa / sector</th><th style="width:9%">Veces</th><th style="width:11%">${esc(etiquetaPct)}</th></tr>
      ${datos.top.map((x, i) => `
        <tr>
          <td class="num">${i + 1}</td>
          <td>${esc(x.texto)}${x.graves ? ` <span class="grave">${x.graves} grave(s)</span>` : ''}<br><span class="cat">${esc(x.categoria)}</span></td>
          <td class="peq">${esc(x.normativa)}</td>
          <td class="num">${x.veces}</td>
          <td class="num">${x.porcentaje}%</td>
        </tr>`).join('')}
    </table>`;
}

export function armarHtmlInforme(d) {
  const { periodo, filtros, emitidoPor, totales, resumen, falencias, auditorias, nombres, excluidas, TIPOS } = d;
  const maxMes = Math.max(1, ...resumen.meses.map((m) => m.total));
  const maxColor = Math.max(1, ...Object.values(resumen.hallazgosPorColor));
  const hoy = new Date();
  const emitido = `${String(hoy.getDate()).padStart(2, '0')}/${String(hoy.getMonth() + 1).padStart(2, '0')}/${hoy.getFullYear()} ${String(hoy.getHours()).padStart(2, '0')}:${String(hoy.getMinutes()).padStart(2, '0')}`;

  const tarjeta = (num, txt, color) =>
    `<td class="kpi"><div class="kn" style="color:${color}">${esc(num)}</div><div class="kt">${esc(txt)}</div></td>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
  <style>
    @page { margin: 18mm 14mm; }
    body { font-family: Arial, Helvetica, sans-serif; color:#222; font-size:11px; }
    .cab { display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid ${NARANJA}; padding-bottom:8px; margin-bottom:12px; }
    .cab img { height:42px; }
    h1 { color:${AZUL}; font-size:20px; margin:0; }
    h2 { color:${AZUL}; font-size:15px; margin:18px 0 6px; border-left:4px solid ${NARANJA}; padding-left:6px; page-break-after:avoid; }
    h3 { color:${AZUL}; font-size:13px; margin:14px 0 4px; page-break-after:avoid; }
    .sub { color:#666; font-size:10px; margin:6px 0 3px; text-transform:uppercase; letter-spacing:.5px; }
    .meta { font-size:10.5px; color:#444; line-height:1.5; }
    table { width:100%; border-collapse:collapse; margin-bottom:6px; }
    th { background:${AZUL}; color:#fff; text-align:left; padding:5px; font-size:10px; }
    td { padding:4px 5px; border-bottom:1px solid #e3e3e3; vertical-align:top; }
    tr { page-break-inside:avoid; }
    tr:nth-child(even) td { background:#f6f8fa; }
    .num { text-align:center; font-weight:bold; }
    .peq { font-size:9.5px; color:#555; }
    .cat { font-size:9px; color:#888; }
    .grave { font-size:9px; color:#fff; background:#E30613; padding:0 4px; border-radius:3px; }
    .kpis td { border:none; background:none !important; }
    .kpi { text-align:center; border:1px solid #ddd !important; border-radius:6px; padding:8px; }
    .kn { font-size:20px; font-weight:bold; }
    .kt { font-size:9.5px; color:#666; }
    .barra { background:#eee; height:10px; border-radius:3px; overflow:hidden; display:flex; }
    .barra div { height:100%; }
    .cats td { border:none; padding:2px 4px; }
    .cnom { width:38%; font-size:10px; }
    .nota { font-size:9.5px; color:#777; background:#f4f4f4; padding:6px; border-radius:4px; margin-top:6px; }
    .ley { display:inline-block; width:9px; height:9px; margin:0 3px 0 10px; vertical-align:middle; }
    .pie { margin-top:20px; font-size:9px; color:#999; text-align:center; border-top:1px solid #ddd; padding-top:6px; }
  </style></head><body>

  <div class="cab">
    <div>
      <h1>Informe de Gestión HyS</h1>
      <div class="meta">
        <b>Período:</b> ${esc(periodo)}<br>
        <b>Tipo:</b> ${esc(filtros.tipo)} &nbsp;·&nbsp; <b>Empresa:</b> ${esc(filtros.empresa || 'Todas')} &nbsp;·&nbsp; <b>Auditor:</b> ${esc(filtros.auditor)}<br>
        <b>Emitido:</b> ${emitido} &nbsp;·&nbsp; <b>Por:</b> ${esc(emitidoPor)}
      </div>
    </div>
    <img src="data:image/png;base64,${LOGO_TOSUD_BASE64}" />
  </div>

  <h2>Resumen</h2>
  <table class="kpis"><tr>
    ${tarjeta(totales.total, 'Auditorías', AZUL)}
    ${tarjeta(resumen.porTipo.hys, 'HyS 911', TIPOS.hys.color)}
    ${tarjeta(resumen.porTipo.hys351, 'HyS 351', TIPOS.hys351.color)}
    ${tarjeta(resumen.porTipo['5s'], '5S', TIPOS['5s'].color)}
    ${tarjeta(resumen.porTipo.fotografico, 'Fotográficos', TIPOS.fotografico.color)}
    ${tarjeta(resumen.porTipo.web, 'Informes web', TIPOS.web.color)}
    ${tarjeta(resumen.promHyS != null ? resumen.promHyS : '-', 'Prom. HyS 911', colorPuntaje(resumen.promHyS))}
    ${tarjeta(resumen.prom351 != null ? resumen.prom351 : '-', 'Prom. HyS 351', colorPuntaje(resumen.prom351))}
    ${tarjeta(resumen.prom5S != null ? resumen.prom5S : '-', 'Promedio 5S', colorPuntaje(resumen.prom5S))}
    ${tarjeta(resumen.totalHallazgos, 'Hallazgos', '#9B59B6')}
  </tr></table>
  <div class="nota">Solo se cuentan auditorías terminadas. Si hay dos del mismo tipo, lugar y fecha, se toma la última.
  Excluidas en total: ${excluidas.sinTerminar} sin terminar · ${excluidas.repetidas} repetidas.</div>

  ${resumen.meses.length ? `
  <h2>Auditorías por mes</h2>
  <div class="meta">
    ${Object.keys(TIPOS).map((t) => `<span class="ley" style="background:${TIPOS[t].color}"></span>${TIPOS[t].corto}`).join('')}
  </div>
  <table class="cats">
    ${resumen.meses.map((m) => `
      <tr>
        <td class="cnom" style="width:18%">${esc(m.nombre)}</td>
        <td><div class="barra">${['hys', 'hys351', '5s', 'fotografico', 'web'].map((t) => m[t] > 0 ? `<div style="width:${(m[t] / maxMes) * 100}%;background:${TIPOS[t].color}"></div>` : '').join('')}</div></td>
        <td class="num" style="width:26%">${m.total} (911: ${m.hys} · 351: ${m.hys351} · 5S ${m['5s']} · Foto ${m.fotografico} · Web ${m.web})</td>
      </tr>`).join('')}
  </table>` : ''}

  ${(falencias.hys.top.length || falencias.h351.top.length || falencias.web.top.length || falencias.s5.top.length || falencias.foto.top.length) ? `
  <h2>Falencias más frecuentes</h2>
  ${falencias.hys.top.length ? `
    <div class="meta">HyS — desvíos por severidad: Leve ${falencias.hys.severidad.Leve} · Media ${falencias.hys.severidad.Media} · <b style="color:#E30613">Grave ${falencias.hys.severidad.Grave}</b></div>` : ''}
  ${tablaFalencias(`Auditoría HyS - Dec. 911/96 (${falencias.cantidades.hys} auditorías)`, falencias.hys, '% de auditorías', TIPOS.hys.color)}
  ${falencias.h351.top.length ? `
    <div class="meta">HyS 351/79 — desvíos por severidad: Leve ${falencias.h351.severidad.Leve} · Media ${falencias.h351.severidad.Media} · <b style="color:#E30613">Grave ${falencias.h351.severidad.Grave}</b></div>` : ''}
  ${tablaFalencias(`Auditoría HyS Industria - Dec. 351/79 (${falencias.cantidades.h351} auditorías)`, falencias.h351, '% de auditorías', TIPOS.hys351.color)}
  ${tablaFalencias(`Auditoría 5S (${falencias.cantidades.s5} auditorías)`, falencias.s5, '% de auditorías', TIPOS['5s'].color)}
  ${tablaFalencias(`Informes fotográficos (${falencias.cantidades.foto} informes, sin condiciones seguras)`, falencias.foto, '% de informes', TIPOS.fotografico.color)}
  ${tablaFalencias(`Informes web (${falencias.cantidades.web} informes, sin condiciones seguras)`, falencias.web, '% de informes', TIPOS.web.color)}
  ` : ''}

  ${resumen.totalHallazgos > 0 ? `
  <h2>Hallazgos por gravedad</h2>
  <table class="cats">
    ${d.COLORES_HALLAZGO_ORDEN.map((c) => `
      <tr><td class="cnom">${esc(d.COLORES_HALLAZGO[c].nombre)}</td>
      <td>${barra(resumen.hallazgosPorColor[c], maxColor, d.COLORES_HALLAZGO[c].hex)}</td>
      <td class="num">${resumen.hallazgosPorColor[c]}</td></tr>`).join('')}
  </table>` : ''}

  ${Object.keys(resumen.porUsuario).length > 0 ? `
  <h2>Por auditor</h2>
  <table>
    <tr><th>Auditor</th><th style="width:20%">Auditorías</th></tr>
    ${Object.entries(resumen.porUsuario).map(([nombre, n]) => `<tr><td>${esc(nombre)}</td><td class="num">${n}</td></tr>`).join('')}
  </table>` : ''}

  ${resumen.obras.length ? `
  <h2>Resumen por obra</h2>
  <table>
    <tr><th>Obra</th><th style="width:10%">Cant.</th><th style="width:11%">Prom. HyS</th><th style="width:11%">Prom. 351</th><th style="width:13%">Prom. 5S</th><th style="width:12%">Hallazgos</th></tr>
    ${resumen.obras.map((o) => `
      <tr>
        <td>${esc(o.obra)}</td>
        <td class="num">${o.cantidad}</td>
        <td class="num" style="color:${colorPuntaje(o.promHyS)}">${o.promHyS != null ? o.promHyS : '-'}</td>
        <td class="num" style="color:${colorPuntaje(o.prom351)}">${o.prom351 != null ? o.prom351 : '-'}</td>
        <td class="num" style="color:${colorPuntaje(o.prom5S)}">${o.prom5S != null ? o.prom5S : '-'}</td>
        <td class="num">${o.hallazgos || '-'}</td>
      </tr>`).join('')}
  </table>` : ''}

  ${auditorias.length ? `
  <h2>Detalle de auditorías (${auditorias.length})</h2>
  <table>
    <tr><th style="width:12%">Fecha</th><th style="width:9%">Tipo</th><th>Obra</th><th style="width:20%">Auditor</th><th style="width:12%">Resultado</th></tr>
    ${auditorias.map((a) => `
      <tr>
        <td>${esc(a.fechaTexto)}</td>
        <td>${esc(a.tipoTexto || (TIPOS[a.tipo] ? TIPOS[a.tipo].corto : a.tipo))}</td>
        <td>${esc(a.obra || '-')}</td>
        <td>${esc(a.auditor || nombres[a.userId] || '-')}</td>
        <td class="num" style="color:${(a.tipo === 'fotografico' || a.tipo === 'web') ? '#555' : colorPuntaje(a.puntaje)}">${esc(a.resultado)}</td>
      </tr>`).join('')}
  </table>` : '<p>No hay auditorías terminadas en este período.</p>'}

  <div class="pie">Generado con AppHyS · TOSUD S.A.</div>
  </body></html>`;
}

// Genera el PDF y abre el menú para guardarlo o compartirlo (Drive, WhatsApp, Mail, Descargas...)
export async function descargarInformePdf(datos, nombreArchivo) {
  const html = armarHtmlInforme(datos);
  const { uri } = await Print.printToFileAsync({ html });
  const disponible = await Sharing.isAvailableAsync();
  if (!disponible) {
    throw new Error('Este dispositivo no permite compartir archivos.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: nombreArchivo || 'Informe de Gestión HyS',
    UTI: 'com.adobe.pdf',
  });
  return uri;
}
