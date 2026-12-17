// Página de descargas (app.nfck.app).
// Lee apps.json, categorias.json (lo genera portal.yml desde categorias.md del repo privado)
// y las Releases del repo público (etiquetas <app>-v<versión>, con el .apk y el resumen).
const REPO = 'CaiRe111/Aplicaciones-APK';
const RELEASES = `https://github.com/${REPO}/releases`;
const ES_ANDROID = /Android/i.test(navigator.userAgent);
const ES_MOVIL = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

document.getElementById('anio').textContent = new Date().getFullYear();
if (!ES_MOVIL) document.getElementById('aviso-pc').hidden = false;

function compararVersion(a, b) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

// Lanzamiento con la versión más alta de una app (o null)
function ultimaVersion(id, releases) {
  const prefijo = `${id}-v`;
  return releases
    .filter(r => !r.draft && r.tag_name.startsWith(prefijo))
    .map(r => ({ r, ver: r.tag_name.slice(prefijo.length) }))
    .filter(x => /^\d+(\.\d+)*$/.test(x.ver))
    .sort((a, b) => compararVersion(b.ver, a.ver))[0] || null;
}

// Viñetas "- ..." de la sección Novedades de las notas del lanzamiento
function novedades(cuerpo) {
  return (cuerpo || '').split(/\r?\n/)
    .map(l => l.match(/^\s*[-*]\s+(.+)/))
    .filter(Boolean)
    .map(m => m[1].replace(/\*\*|`/g, '').trim());
}

const mb = bytes => (bytes / 1048576).toFixed(1).replace('.', ',') + ' MB';

function boton(texto, url, clase) {
  const a = document.createElement('a');
  a.className = `boton ${clase}`;
  a.textContent = texto;
  if (url) a.href = url;
  return a;
}

function tarjeta(app, ultima, categorias) {
  const n = document.getElementById('tpl-app').content.cloneNode(true);
  n.querySelector('.app').dataset.categoria = app.categoria || '';
  // ?v=<versión>: cada versión nueva obliga a descargar el ícono y la portada (evita la caché vieja)
  const v = ultima ? `?v=${ultima.ver}` : '';
  n.querySelector('.portada').src = `img/${app.id}-portada.jpg${v}`;
  n.querySelector('.portada').alt = `Captura de ${app.nombre}`;
  n.querySelector('.icono').src = `img/${app.id}-icono.png${v}`;
  n.querySelector('.nombre').textContent = app.nombre;
  n.querySelector('.chip').textContent = categorias[app.categoria] || app.categoria || '';
  n.querySelector('.descripcion').textContent = app.descripcion || '';
  const version = n.querySelector('.version');
  const acciones = n.querySelector('.acciones');

  const apk = ultima && ultima.r.assets.find(a => a.name.endsWith('.apk'));
  if (!apk) {
    version.textContent = 'Próximamente';
    acciones.append(boton('Sin descarga aún', null, 'desactivado'));
    return n;
  }
  const { r, ver } = ultima;
  const fecha = new Date(r.published_at).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
  version.textContent = `Versión ${ver} · ${fecha} · ${mb(apk.size)}`;
  const descarga = boton('Descargar APK', apk.browser_download_url, 'principal');
  descarga.setAttribute('download', '');
  acciones.append(descarga);

  const items = novedades(r.body);
  if (items.length) {
    const det = n.querySelector('.novedades');
    const ul = det.querySelector('ul');
    for (const t of items) { const li = document.createElement('li'); li.textContent = t; ul.append(li); }
    det.hidden = false;
  }
  return n;
}

// Nombre de cada categoría por ID, en el orden de categorias.md
async function cargarCategorias() {
  try {
    const lista = await (await fetch('categorias.json', { cache: 'no-cache' })).json();
    return Object.fromEntries(lista.map(c => [c.id, c.nombre]));
  } catch (e) {
    return {};
  }
}

// Botones de filtro: "Todos" + las categorías que tienen apps
function filtros(apps, categorias) {
  const nav = document.getElementById('filtros');
  const orden = Object.keys(categorias);
  const pos = id => (orden.indexOf(id) + 1) || 999;
  const usadas = [...new Set(apps.map(a => a.categoria).filter(Boolean))].sort((a, b) => pos(a) - pos(b));
  if (!usadas.length) return;
  const elegir = (id, b) => {
    nav.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    document.querySelectorAll('.app').forEach(t => { t.hidden = !!id && t.dataset.categoria !== id; });
  };
  for (const id of ['', ...usadas]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = id ? (categorias[id] || id) : 'Todos';
    b.addEventListener('click', () => elegir(id, b));
    nav.append(b);
  }
  elegir('', nav.firstChild);
  nav.hidden = false;
}

function mensaje(cont, clase, html) {
  cont.innerHTML = '';
  const p = document.createElement('p');
  p.className = clase;
  p.innerHTML = html;
  cont.append(p);
}

async function iniciar() {
  const cont = document.getElementById('apps');
  let apps;
  try {
    apps = await (await fetch('apps.json', { cache: 'no-cache' })).json();
  } catch (e) {
    return mensaje(cont, 'error', `Error al cargar la página. <a href="${RELEASES}">Ver descargas en GitHub</a>.`);
  }
  if (!apps.length) return mensaje(cont, 'vacio', 'Pronto habrá apps aquí.');

  let releases = [];
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100`);
    if (!res.ok) throw new Error(res.status);
    releases = await res.json();
  } catch (e) {
    return mensaje(cont, 'error', `No se pudieron cargar las versiones. <a href="${RELEASES}">Ver descargas en GitHub</a>.`);
  }
  const categorias = await cargarCategorias();
  cont.innerHTML = '';
  apps.forEach(a => cont.append(tarjeta(a, ultimaVersion(a.id, releases), categorias)));
  filtros(apps, categorias);
}

iniciar();
