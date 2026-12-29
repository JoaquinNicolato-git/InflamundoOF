// --- CARGA DE DATOS SEGURA ---
function cargarStorage(clave, fallback = []) {
  try {
    const raw = localStorage.getItem(clave);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error(`Error al cargar ${clave}:`, e);
    return fallback;
  }
}

function escaparHTML(texto = '') {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hoyISO() {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  const d = String(ahora.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

let inflables = cargarStorage('inflamundo_data').map(i => ({
  ...i,
  ubicacion: i.ubicacion || 'Galpón'
}));
let tareas = cargarStorage('inflamundo_tareas').map(t => ({
  ...t,
  fechaLimite: t.fechaLimite || '',
  urgencia: t.urgencia || 'media',
  hecha: Boolean(t.hecha)
}));
let vehiculos = cargarStorage('inflamundo_vehiculos');
let personal = cargarStorage('inflamundo_personal');
let turbinas = cargarStorage('inflamundo_turbinas');
let cables = cargarStorage('inflamundo_cables');
let puffsGazebos = cargarStorage('inflamundo_puffs_gazebos');
let pagos = cargarStorage('inflamundo_pagos');
let gastos = cargarStorage('inflamundo_gastos');
let filtroPeriodo = 'todos'; // 'todos' | 'hoy' | 'manana' | 'semana'
let chartModo = 'mes'; // 'mes' | 'semana'
let chartOffset = 0; // 0 = actual, -1 = anterior, etc.
let eventoPagoActual = null;

// --- GUARDADO ---
function guardar() {
  localStorage.setItem('inflamundo_data', JSON.stringify(inflables));
  render();
}

function guardarTareas() {
  localStorage.setItem('inflamundo_tareas', JSON.stringify(tareas));
  renderTareas();
}

function guardarVehiculos() {
  localStorage.setItem('inflamundo_vehiculos', JSON.stringify(vehiculos));
  renderVehiculos();
}

function guardarPersonal() {
  localStorage.setItem('inflamundo_personal', JSON.stringify(personal));
  renderPersonal();
}

function guardarTurbinas() {
  localStorage.setItem('inflamundo_turbinas', JSON.stringify(turbinas));
  renderStockGenerico(turbinas, 'lista-turbinas', '💨', 'No hay turbinas registradas.', guardarTurbinas, 'turbina');
  renderResumenInicio();
}

function guardarCables() {
  localStorage.setItem('inflamundo_cables', JSON.stringify(cables));
  renderStockGenerico(cables, 'lista-cables', '🔌', 'No hay cables registrados.', guardarCables, 'cable');
  renderResumenInicio();
}

function guardarPuffsGazebos() {
  localStorage.setItem('inflamundo_puffs_gazebos', JSON.stringify(puffsGazebos));
  renderStockGenerico(puffsGazebos, 'lista-puffs-gazebos', '🎪', 'No hay puffs ni gazebos registrados.', guardarPuffsGazebos, 'puff');
  renderResumenInicio();
}

function guardarPagos() {
  localStorage.setItem('inflamundo_pagos', JSON.stringify(pagos));
  renderPagosYGastos();
}

function guardarGastos() {
  localStorage.setItem('inflamundo_gastos', JSON.stringify(gastos));
  renderPagosYGastos();
}

// --- FECHAS (HORA LOCAL SIN DESFASE UTC) ---
function parseFechaLocal(fechaStr) {
  if (!fechaStr) return null;
  const partes = fechaStr.split('-').map(Number);
  if (partes.length !== 3 || partes.some(isNaN)) return null;
  return new Date(partes[0], partes[1] - 1, partes[2]);
}

function calcularDiasDesde(fechaStr) {
  const fecha = parseFechaLocal(fechaStr);
  if (!fecha) return 0;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((hoy - fecha) / (1000 * 60 * 60 * 24)));
}

function calcularDiasHasta(fechaLimiteStr) {
  const limite = parseFechaLocal(fechaLimiteStr);
  if (!limite) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.ceil((limite - hoy) / (1000 * 60 * 60 * 24));
}

// --- MENÚ LATERAL DERECHO Y NAVEGACIÓN ---
const drawer = document.getElementById('drawer-menu');
const backdrop = document.getElementById('drawer-backdrop');
const btnAbrirMenu = document.getElementById('btn-abrir-menu');
const btnCerrarMenu = document.getElementById('btn-cerrar-menu');

function abrirMenu() {
  drawer?.classList.add('open');
  backdrop?.classList.add('open');
  drawer?.setAttribute('aria-hidden', 'false');
  btnAbrirMenu?.setAttribute('aria-expanded', 'true');
}

function cerrarMenu() {
  document.activeElement?.blur();
  drawer?.classList.remove('open');
  backdrop?.classList.remove('open');
  drawer?.setAttribute('aria-hidden', 'true');
  btnAbrirMenu?.setAttribute('aria-expanded', 'false');
}

btnAbrirMenu?.addEventListener('click', (e) => {
  e.stopPropagation();
  abrirMenu();
});

btnCerrarMenu?.addEventListener('click', (e) => {
  e.stopPropagation();
  cerrarMenu();
});

backdrop?.addEventListener('click', cerrarMenu);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (drawer?.classList.contains('open')) cerrarMenu();
    cerrarModalEvento();
    cerrarModalPago();
  }
});

function navegarA(paginaId) {
  document.querySelectorAll('.pagina').forEach(pag => pag.classList.remove('active'));
  document.querySelectorAll('.drawer-link').forEach(btn => btn.classList.remove('active'));

  document.getElementById(`pag-${paginaId}`)?.classList.add('active');
  document.getElementById(`nav-${paginaId}`)?.classList.add('active');

  if (paginaId === 'pagos') {
    renderPagosYGastos();
  }

  cerrarMenu();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('.drawer-link[data-page]').forEach(btn => {
  btn.addEventListener('click', () => {
    navegarA(btn.dataset.page);
  });
});

// --- PESTAÑAS DE CARGA EN INVENTARIO ---
document.querySelectorAll('.tab-btn[data-tab]').forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.carga-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.querySelector(`.carga-panel[data-panel="${target}"]`)?.classList.add('active');
  });
});

// --- SONIDO SUTIL ---
function reproducirSonidoClick(tipo = 'normal') {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.frequency.setValueAtTime(tipo === 'urgente' ? 760 : 420, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);

    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  } catch (e) {}
}

// --- LONG PRESS ---
function agregarEventoLongPress(elemento, callback) {
  let timer = null;

  const iniciar = (e) => {
    if (['BUTTON', 'INPUT', 'SELECT', 'LABEL'].includes(e.target.tagName)) return;
    timer = setTimeout(() => callback(), 900);
  };

  const cancelar = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  elemento.addEventListener('mousedown', iniciar);
  elemento.addEventListener('touchstart', iniciar, { passive: true });
  elemento.addEventListener('mouseup', cancelar);
  elemento.addEventListener('mouseleave', cancelar);
  elemento.addEventListener('touchend', cancelar);
  elemento.addEventListener('touchcancel', cancelar);
  elemento.addEventListener('touchmove', cancelar);
}

// --- RESUMEN EN USO (INICIO) ---
function renderResumenInicio() {
  const cont = document.getElementById('resumen-en-uso');
  if (!cont) return;

  const activos = [
    ...puffsGazebos.filter(i => (i.usados || 0) > 0),
    ...turbinas.filter(i => (i.usados || 0) > 0),
    ...cables.filter(i => (i.usados || 0) > 0)
  ];

  if (activos.length === 0) {
    cont.innerHTML = '';
    return;
  }

  const textoItems = activos
    .map(i => `<strong>${Number(i.usados)} ${escaparHTML(i.nombre)}</strong>`)
    .join(', ');

  cont.innerHTML = `
    <div class="banner-uso">
      <div>📦 En uso actualmente: ${textoItems}</div>
      <button type="button" class="btn-action btn-amber" onclick="reiniciarUsosGenerales()">
        Resetear usos
      </button>
    </div>
  `;
}

function reiniciarUsosGenerales() {
  if (!confirm('¿Confirmás que volvieron todos los accesorios al galpón?')) return;
  reproducirSonidoClick('normal');

  puffsGazebos.forEach(i => { i.usados = 0; });
  turbinas.forEach(i => { i.usados = 0; });
  cables.forEach(i => { i.usados = 0; });

  localStorage.setItem('inflamundo_puffs_gazebos', JSON.stringify(puffsGazebos));
  localStorage.setItem('inflamundo_turbinas', JSON.stringify(turbinas));
  localStorage.setItem('inflamundo_cables', JSON.stringify(cables));

  renderStockGenerico(puffsGazebos, 'lista-puffs-gazebos', '🎪', 'No hay puffs ni gazebos registrados.', guardarPuffsGazebos, 'puff');
  renderStockGenerico(turbinas, 'lista-turbinas', '💨', 'No hay turbinas registradas.', guardarTurbinas, 'turbina');
  renderStockGenerico(cables, 'lista-cables', '🔌', 'No hay cables registrados.', guardarCables, 'cable');
  renderResumenInicio();
}

// --- STOCK GENÉRICO (TURBINAS, CABLES, PUFFS/GAZEBOS) ---
const colecciones = {
  turbina: { get: () => turbinas, save: guardarTurbinas, label: 'la turbina' },
  cable: { get: () => cables, save: guardarCables, label: 'el cable' },
  puff: { get: () => puffsGazebos, save: guardarPuffsGazebos, label: 'el ítem' }
};

function ajustarUso(clave, id, cambio) {
  const cfg = colecciones[clave];
  if (!cfg) return;
  const lista = cfg.get();
  const item = lista.find(i => i.id === id);
  if (!item) return;

  const nuevoUso = (item.usados || 0) + cambio;
  if (nuevoUso >= 0 && nuevoUso <= item.total) {
    reproducirSonidoClick('normal');
    item.usados = nuevoUso;
    cfg.save();
  }
}

function devolverParcial(clave, id) {
  const cfg = colecciones[clave];
  if (!cfg) return;
  const lista = cfg.get();
  const item = lista.find(i => i.id === id);
  if (!item || !item.usados) return;

  const resp = prompt(`¿Cuántos "${item.nombre}" devolviste? (En uso: ${item.usados})`, item.usados);
  if (resp === null) return;

  const cant = parseInt(resp, 10);
  if (isNaN(cant) || cant <= 0) return;
  if (cant > item.usados) {
    alert(`No podés devolver más de los que están en uso (${item.usados}).`);
    return;
  }

  reproducirSonidoClick('normal');
  item.usados -= cant;
  cfg.save();
}

function devolverTodo(clave, id) {
  const cfg = colecciones[clave];
  if (!cfg) return;
  const lista = cfg.get();
  const item = lista.find(i => i.id === id);
  if (!item) return;

  reproducirSonidoClick('normal');
  item.usados = 0;
  cfg.save();
}

function renderStockGenerico(lista, contenedorId, icono, textoVacio, guardarFn, clave) {
  const cont = document.getElementById(contenedorId);
  if (!cont) return;
  cont.innerHTML = '';

  if (lista.length === 0) {
    cont.innerHTML = `<p class="empty-msg">${escaparHTML(textoVacio)}</p>`;
    return;
  }

  lista.forEach(item => {
    const usados = item.usados || 0;
    const disponibles = item.total - usados;
    const el = document.createElement('div');
    el.className = 'item-card';

    el.innerHTML = `
      <div class="item-top">
        <div>
          <strong>${icono} ${escaparHTML(item.nombre)}</strong>
          <div class="item-meta">
            Total: <strong>${item.total}</strong> · Disp.: <strong style="color:#0f7b6c;">${disponibles}</strong> · En uso: <strong style="color:#d97706;">${usados}</strong>
          </div>
        </div>
      </div>
      <div class="item-actions">
        <button type="button" class="btn-step btn-red" onclick="ajustarUso('${clave}', ${item.id}, -1)">-</button>
        <span style="font-weight:700; min-width:22px; text-align:center;">${usados}</span>
        <button type="button" class="btn-step btn-green" onclick="ajustarUso('${clave}', ${item.id}, 1)">+</button>
        ${usados > 0 ? `
          <button type="button" class="btn-action btn-blue" onclick="devolverParcial('${clave}', ${item.id})">↩ Devolver</button>
          <button type="button" class="btn-action btn-green" onclick="devolverTodo('${clave}', ${item.id})">✓ Todo</button>
        ` : ''}
      </div>
    `;

    agregarEventoLongPress(el, () => {
      const label = colecciones[clave]?.label || 'el ítem';
      if (confirm(`¿Eliminar ${label} "${item.nombre}"?`)) {
        const filtrada = lista.filter(i => i.id !== item.id);
        if (clave === 'turbina') turbinas = filtrada;
        if (clave === 'cable') cables = filtrada;
        if (clave === 'puff') puffsGazebos = filtrada;
        guardarFn();
      }
    });

    cont.appendChild(el);
  });
}

// --- INFLABLES ---
const UBICACIONES_DISPONIBLES = ['Galpón', 'Lavadero', 'En evento', 'Reparación'];

function render() {
  const contLimpieza = document.getElementById('lista-limpieza');
  const contInactivos = document.getElementById('lista-inactivos');
  const contInventario = document.getElementById('lista-inventario');

  if (contLimpieza) contLimpieza.innerHTML = '';
  if (contInactivos) contInactivos.innerHTML = '';
  if (contInventario) contInventario.innerHTML = '';

  const ordenados = [...inflables].sort((a, b) => {
    if (Boolean(a.urgente) !== Boolean(b.urgente)) return b.urgente ? 1 : -1;
    if ((a.estado === 'por_limpiar') !== (b.estado === 'por_limpiar')) {
      return a.estado === 'por_limpiar' ? -1 : 1;
    }
    return calcularDiasDesde(b.ultimoUso) - calcularDiasDesde(a.ultimoUso);
  });

  let cantLimpieza = 0;
  let cantInactivos = 0;

  ordenados.forEach(item => {
    const diasUso = calcularDiasDesde(item.ultimoUso);
    const esInactivo = diasUso >= 15;
    const estaPorLimpiar = item.estado === 'por_limpiar';
    const ubicacionActual = UBICACIONES_DISPONIBLES.includes(item.ubicacion) ? item.ubicacion : 'Galpón';

    const opcionesUbicacion = UBICACIONES_DISPONIBLES.map(
      ub => `<option value="${ub}" ${ub === ubicacionActual ? 'selected' : ''}>${ub}</option>`
    ).join('');

    const cardInv = document.createElement('div');
    cardInv.className = `item-card ${item.urgente ? 'estado-urgente' : ''}`;

    cardInv.innerHTML = `
      <div class="item-top">
        <div>
          <strong>${escaparHTML(item.nombre)}</strong>
          ${item.urgente ? '<span class="badge badge-urgente">Urgente</span>' : ''}
          ${esInactivo ? '<span class="badge badge-inactivo">+15d sin uso</span>' : ''}
          <div class="item-meta">Último uso: hace ${diasUso} ${diasUso === 1 ? 'día' : 'días'} · Lugar: <strong>${escaparHTML(ubicacionActual)}</strong></div>
        </div>
      </div>
      <div class="ubicacion-row">
        <label for="ub-${item.id}">Ubicación:</label>
        <select id="ub-${item.id}" onchange="actualizarUbicacionInflable(${item.id}, this.value)">
          ${opcionesUbicacion}
        </select>
      </div>
      <div class="item-actions">
        <button type="button" class="btn-action ${estaPorLimpiar ? 'btn-gray' : 'btn-green'}" onclick="marcarUso(${item.id})">
          ${estaPorLimpiar ? 'En limpieza' : 'Marcar usado'}
        </button>
        <button type="button" class="btn-action btn-amber" onclick="toggleUrgente(${item.id})">
          ${item.urgente ? 'Quitar urgente' : 'Urgente'}
        </button>
      </div>
    `;

    agregarEventoLongPress(cardInv, () => {
      if (confirm(`¿Eliminar el inflable "${item.nombre}"?`)) {
        inflables = inflables.filter(i => i.id !== item.id);
        guardar();
      }
    });

    contInventario?.appendChild(cardInv);

    if (estaPorLimpiar) {
      cantLimpieza++;
      const cardLimp = document.createElement('div');
      cardLimp.className = `item-card ${item.urgente ? 'estado-urgente' : ''}`;
      cardLimp.innerHTML = `
        <div class="item-top">
          <div>
            <strong>${escaparHTML(item.nombre)}</strong>
            ${item.urgente ? '<span class="badge badge-urgente">Prioridad alta</span>' : ''}
            <div class="item-meta">Lugar: <strong>${escaparHTML(ubicacionActual)}</strong> · Uso hace ${diasUso}d</div>
          </div>
          <button type="button" class="btn-action btn-green" onclick="marcarLimpio(${item.id})">✓ Limpio</button>
        </div>
      `;
      contLimpieza?.appendChild(cardLimp);
    }

    if (esInactivo) {
      cantInactivos++;
      const cardInact = document.createElement('div');
      cardInact.className = 'item-card';
      cardInact.innerHTML = `
        <div class="item-top">
          <div>
            <strong>${escaparHTML(item.nombre)}</strong>
            <div class="item-meta">Lugar: ${escaparHTML(ubicacionActual)} · ${diasUso} días sin uso</div>
          </div>
          <span class="badge badge-inactivo">Revisar</span>
        </div>
      `;
      contInactivos?.appendChild(cardInact);
    }
  });

  if (contLimpieza && cantLimpieza === 0) {
    contLimpieza.innerHTML = '<p class="empty-msg">No hay inflables pendientes de limpieza.</p>';
  }
  if (contInactivos && cantInactivos === 0) {
    contInactivos.innerHTML = '<p class="empty-msg">Todos los inflables tuvieron movimiento en los últimos 15 días.</p>';
  }

  const badgeLimp = document.getElementById('count-limpieza');
  const badgeInact = document.getElementById('count-inactivos');
  if (badgeLimp) badgeLimp.textContent = String(cantLimpieza);
  if (badgeInact) badgeInact.textContent = String(cantInactivos);
}

function actualizarUbicacionInflable(id, nuevaUbicacion) {
  const item = inflables.find(i => i.id === id);
  if (!item) return;
  reproducirSonidoClick('normal');
  item.ubicacion = nuevaUbicacion;
  if (nuevaUbicacion === 'En evento') {
    item.estado = 'por_limpiar';
    item.ultimoUso = hoyISO();
  }
  guardar();
}

function toggleUrgente(id) {
  reproducirSonidoClick('urgente');
  const item = inflables.find(i => i.id === id);
  if (!item) return;
  item.urgente = !item.urgente;
  if (item.urgente) item.estado = 'por_limpiar';
  guardar();
}

function marcarUso(id) {
  reproducirSonidoClick('normal');
  const item = inflables.find(i => i.id === id);
  if (!item) return;
  if (item.estado === 'por_limpiar') {
    item.estado = 'limpio';
    item.ubicacion = 'Galpón';
  } else {
    item.estado = 'por_limpiar';
    item.ubicacion = 'Lavadero';
    item.ultimoUso = hoyISO();
  }
  guardar();
}

function marcarLimpio(id) {
  reproducirSonidoClick('normal');
  const item = inflables.find(i => i.id === id);
  if (!item) return;
  item.estado = 'limpio';
  item.urgente = false;
  item.ubicacion = 'Galpón';
  item.ultimoUso = hoyISO();
  guardar();
}

// --- TAREAS CON FECHA LÍMITE, URGENCIA Y COMPLETADO ---
const PESO_URGENCIA = { alta: 3, media: 2, baja: 1 };
const ETIQUETA_URGENCIA = {
  alta: 'Urgencia alta',
  media: 'Urgencia media',
  baja: 'Urgencia baja'
};

function formatearEstadoFecha(fechaLimiteStr) {
  const dias = calcularDiasHasta(fechaLimiteStr);
  if (dias === null) return '';
  if (dias < 0) return `<span class="badge badge-urgente">Vencida hace ${Math.abs(dias)}d (${escaparHTML(fechaLimiteStr)})</span>`;
  if (dias === 0) return `<span class="badge badge-urgente">Vence hoy (${escaparHTML(fechaLimiteStr)})</span>`;
  if (dias <= 2) return `<span class="badge badge-inactivo">Vence en ${dias}d (${escaparHTML(fechaLimiteStr)})</span>`;
  return `<span class="badge urg-baja">Límite: ${escaparHTML(fechaLimiteStr)}</span>`;
}

function renderTareas() {
  const contTareas = document.getElementById('lista_tareas');
  if (!contTareas) return;
  contTareas.innerHTML = '';

  if (tareas.length === 0) {
    contTareas.innerHTML = '<p class="empty-msg">No hay tareas registradas.</p>';
    return;
  }

  const ordenadas = [...tareas].sort((a, b) => {
    if (Boolean(a.hecha) !== Boolean(b.hecha)) return a.hecha ? 1 : -1;
    const diffUrg = (PESO_URGENCIA[b.urgencia] || 2) - (PESO_URGENCIA[a.urgencia] || 2);
    if (diffUrg !== 0) return diffUrg;
    const da = calcularDiasHasta(a.fechaLimite);
    const db = calcularDiasHasta(b.fechaLimite);
    if (da === null && db === null) return 0;
    if (da === null) return 1;
    if (db === null) return -1;
    return da - db;
  });

  ordenadas.forEach(tarea => {
    const urg = ['alta', 'media', 'baja'].includes(tarea.urgencia) ? tarea.urgencia : 'media';
    const el = document.createElement('div');
    el.className = `item-card tarea-card borde-urg-${urg} ${tarea.hecha ? 'tarea-hecha' : ''}`;

    el.innerHTML = `
      <input
        type="checkbox"
        class="tarea-check"
        ${tarea.hecha ? 'checked' : ''}
        onchange="toggleTareaHecha(${tarea.id})"
        aria-label="Marcar tarea como hecha"
      >
      <div class="tarea-body">
        <div class="tarea-texto">${escaparHTML(tarea.texto)}</div>
        <div class="item-meta" style="margin-top:6px; display:flex; flex-wrap:wrap; gap:4px; align-items:center;">
          <span class="badge urg-${urg}" style="margin-left:0;">${ETIQUETA_URGENCIA[urg]}</span>
          ${formatearEstadoFecha(tarea.fechaLimite)}
        </div>
      </div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Borrar la tarea "${tarea.texto}"?`)) {
        tareas = tareas.filter(t => t.id !== tarea.id);
        guardarTareas();
      }
    });

    contTareas.appendChild(el);
  });
}

function toggleTareaHecha(id) {
  reproducirSonidoClick('normal');
  const tarea = tareas.find(t => t.id === id);
  if (!tarea) return;
  tarea.hecha = !tarea.hecha;
  guardarTareas();
}

document.getElementById('btn-limpiar-hechas')?.addEventListener('click', () => {
  const hechas = tareas.filter(t => t.hecha);
  if (hechas.length === 0) return;
  if (!confirm(`¿Eliminar ${hechas.length} tarea(s) marcada(s) como hecha(s)?`)) return;
  reproducirSonidoClick('normal');
  tareas = tareas.filter(t => !t.hecha);
  guardarTareas();
});

// --- VEHÍCULOS ---
function renderVehiculos() {
  const cont = document.getElementById('lista-vehiculos');
  if (!cont) return;
  cont.innerHTML = '';

  if (vehiculos.length === 0) {
    cont.innerHTML = '<p class="empty-msg">No hay camionetas registradas.</p>';
    return;
  }

  vehiculos.forEach(v => {
    const diasAceite = calcularDiasHasta(v.fechaAceite);
    const diasVtv = calcularDiasHasta(v.fechaVtv);
    const diasGas = calcularDiasHasta(v.fechaGas);

    const alertaAceite = diasAceite !== null && diasAceite <= 15;
    const alertaVtv = diasVtv !== null && diasVtv <= 15;
    const alertaGas = diasGas !== null && diasGas <= 15;

    const el = document.createElement('div');
    el.className = 'vehiculo-card';
    el.innerHTML = `
      <div><strong>🚚 ${escaparHTML(v.nombre)}</strong></div>
      <div class="mantenimiento-grid">
        <div class="mantenimiento-item ${alertaAceite ? 'alerta-roja' : ''}">
          <label>🛢️ Cambio de Aceite</label>
          <input type="date" value="${escaparHTML(v.fechaAceite || '')}" onchange="actualizarMantenimiento(${v.id}, 'fechaAceite', this.value)">
          ${alertaAceite ? `<span style="font-size:11px; font-weight:700;">⚠️ ${diasAceite < 0 ? 'Vencido' : `Quedan ${diasAceite} días`}</span>` : ''}
        </div>
        <div class="mantenimiento-item ${alertaVtv ? 'alerta-roja' : ''}">
          <label>📋 VTV</label>
          <input type="date" value="${escaparHTML(v.fechaVtv || '')}" onchange="actualizarMantenimiento(${v.id}, 'fechaVtv', this.value)">
          ${alertaVtv ? `<span style="font-size:11px; font-weight:700;">⚠️ ${diasVtv < 0 ? 'Vencido' : `Quedan ${diasVtv} días`}</span>` : ''}
        </div>
        <div class="mantenimiento-item ${alertaGas ? 'alerta-roja' : ''}">
          <label>🔥 Oblea de Gas</label>
          <input type="date" value="${escaparHTML(v.fechaGas || '')}" onchange="actualizarMantenimiento(${v.id}, 'fechaGas', this.value)">
          ${alertaGas ? `<span style="font-size:11px; font-weight:700;">⚠️ ${diasGas < 0 ? 'Vencido' : `Quedan ${diasGas} días`}</span>` : ''}
        </div>
      </div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Eliminar camioneta "${v.nombre}"?`)) {
        vehiculos = vehiculos.filter(veh => veh.id !== v.id);
        guardarVehiculos();
      }
    });

    cont.appendChild(el);
  });
}

function actualizarMantenimiento(idVehiculo, campo, nuevaFecha) {
  const vehiculo = vehiculos.find(v => v.id === idVehiculo);
  if (!vehiculo) return;
  vehiculo[campo] = nuevaFecha;
  guardarVehiculos();
}

// --- PERSONAL ---
function renderPersonal() {
  const cont = document.getElementById('lista-personal');
  if (!cont) return;
  cont.innerHTML = '';

  if (personal.length === 0) {
    cont.innerHTML = '<p class="empty-msg">No hay personal registrado.</p>';
    return;
  }

  personal.forEach(p => {
    const trabajando = p.estado === 'trabajando';
    const estadoHtml = trabajando
      ? '<span style="color:#0f7b6c; font-weight:600;">🟢 Trabajando</span>'
      : '<span style="color:#787774;">Fuera de turno</span>';

    const btnHtml = trabajando
      ? `<button type="button" class="btn-action btn-amber" onclick="marcarEgreso(${p.id})">Egreso</button>`
      : `<button type="button" class="btn-action btn-green" onclick="marcarIngreso(${p.id})">Ingreso</button>`;

    const el = document.createElement('div');
    el.className = 'item-card';
    el.innerHTML = `
      <div class="item-top" style="align-items:center;">
        <div>
          <strong>👷 ${escaparHTML(p.nombre)}</strong>
          <div class="item-meta">${estadoHtml}</div>
          ${p.ultimoTiempo ? `<div class="item-meta">Último turno: ${escaparHTML(p.ultimoTiempo)}</div>` : ''}
        </div>
        ${btnHtml}
      </div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Eliminar a "${p.nombre}"?`)) {
        personal = personal.filter(per => per.id !== p.id);
        guardarPersonal();
      }
    });

    cont.appendChild(el);
  });
}

// --- AGENDA GOOGLE CALENDAR ---
const CALENDAR_API_URL = 'https://script.google.com/macros/s/AKfycbwmTktdYZG-pDUBmzPrBu0IHvBqTZBJMMAn5LzmBbmrGHHjO8MIHOg6lf6CvdKAFuXS/exec';

let agendaEventos = cargarStorage('inflamundo_agenda', []);
let agendaUltimaSync = localStorage.getItem('inflamundo_agenda_sync') || '';
let calTipoVista = localStorage.getItem('inflamundo_agenda_vista') === 'agenda' ? 'agenda' : 'mes';

let calFechaVista = new Date();
calFechaVista.setDate(1);
let calFechaSeleccionada = hoyISO();

function obtenerIdEventoAgenda(ev) {
  if (ev.id) return String(ev.id);
  return `${ev.inicio || ''}_${ev.titulo || ''}`;
}

function actualizarEstadoVistaAgenda() {
  const esAgenda = calTipoVista === 'agenda';
  const weekdays = document.getElementById('cal-weekdays');
  const grid = document.getElementById('cal-grid');
  const listaAgenda = document.getElementById('cal-agenda-lista');

  document.getElementById('vista-mes')?.classList.toggle('active', !esAgenda);
  document.getElementById('vista-agenda')?.classList.toggle('active', esAgenda);

  if (weekdays) {
    weekdays.hidden = esAgenda;
    weekdays.style.display = esAgenda ? 'none' : 'grid';
  }
  if (grid) {
    grid.hidden = esAgenda;
    grid.style.display = esAgenda ? 'none' : 'grid';
  }
  if (listaAgenda) {
    listaAgenda.hidden = !esAgenda;
    listaAgenda.style.display = esAgenda ? 'flex' : 'none';
  }
}

document.querySelectorAll('.cal-vista-btn[data-vista]').forEach(btn => {
  btn.addEventListener('click', () => {
    calTipoVista = btn.dataset.vista === 'agenda' ? 'agenda' : 'mes';
    localStorage.setItem('inflamundo_agenda_vista', calTipoVista);
    reproducirSonidoClick('normal');
    renderAgenda();
  });
});

function fechaAISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatearHora(isoString, todoElDia) {
  if (todoElDia) return 'Todo el día';
  return new Date(isoString).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function abrirModalEvento(ev) {
  const backdrop = document.getElementById('evento-modal-backdrop');
  const titulo = document.getElementById('ev-modal-titulo');
  const body = document.getElementById('ev-modal-body');
  if (!backdrop || !titulo || !body) return;

  const fechaTexto = new Date(ev.inicio).toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const horario = ev.todoElDia
    ? 'Todo el día'
    : `${formatearHora(ev.inicio, false)} a ${formatearHora(ev.fin, false)}`;

  const mapsUrl = ev.ubicacion
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.ubicacion)}`
    : '';

  const evId = obtenerIdEventoAgenda(ev);
  const pagoExistente = pagos.find(p => p.eventoId === evId);
  const textoBotonPago = pagoExistente ? 'Editar pago registrado' : '💵 Registrar pago';

  titulo.textContent = ev.titulo || 'Pedido sin título';
  body.innerHTML = `
    <div class="ev-row">
      <div class="ev-label">Fecha y horario</div>
      <div class="ev-value">${escaparHTML(fechaTexto)}\n${escaparHTML(horario)}</div>
    </div>
    ${ev.ubicacion ? `
      <div class="ev-row">
        <div class="ev-label">Ubicación</div>
        <div class="ev-value">${escaparHTML(ev.ubicacion)}</div>
        <a class="agenda-link-maps" href="${mapsUrl}" target="_blank" rel="noopener">Abrir en Google Maps ↗</a>
      </div>
    ` : ''}
    <div class="ev-row">
      <div class="ev-label">Información / Planilla</div>
      <div class="ev-value">${ev.descripcion ? escaparHTML(ev.descripcion) : 'Sin detalles adicionales.'}</div>
    </div>
    <button type="button" class="btn-primary" id="btn-abrir-pago-desde-ev">${textoBotonPago}</button>
  `;

  document.getElementById('btn-abrir-pago-desde-ev')?.addEventListener('click', () => {
    cerrarModalEvento();
    abrirModalPagoDesdeEvento(ev);
  });

  backdrop.classList.add('open');
}

function cerrarModalEvento() {
  document.getElementById('evento-modal-backdrop')?.classList.remove('open');
}

document.getElementById('btn-cerrar-ev-modal')?.addEventListener('click', cerrarModalEvento);
document.getElementById('evento-modal-backdrop')?.addEventListener('click', (e) => {
  if (e.target.id === 'evento-modal-backdrop') cerrarModalEvento();
});

function renderAgendaListaApilada(anio, mes, hoyKey) {
  const listaCont = document.getElementById('cal-agenda-lista');
  if (!listaCont) return;

  const eventosMes = [...agendaEventos]
    .filter(ev => {
      const f = new Date(ev.inicio);
      return f.getFullYear() === anio && f.getMonth() === mes;
    })
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));

  listaCont.innerHTML = '';

  if (eventosMes.length === 0) {
    listaCont.innerHTML = '<p class="empty-msg">No hay pedidos registrados en este mes.</p>';
    return;
  }

  const grupos = new Map();
  eventosMes.forEach(ev => {
    const key = fechaAISO(new Date(ev.inicio));
    if (!grupos.has(key)) grupos.set(key, []);
    grupos.get(key).push(ev);
  });

  grupos.forEach((evs, key) => {
    const fechaObj = parseFechaLocal(key);
    const esHoy = key === hoyKey;
    const diaNum = fechaObj ? String(fechaObj.getDate()) : key.slice(-2);
    const diaSem = fechaObj
      ? fechaObj.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')
      : '';

    const filaEl = document.createElement('div');
    filaEl.className = `agenda-dia-fila ${esHoy ? 'es-hoy' : ''}`;

    const colFecha = document.createElement('div');
    colFecha.className = 'agenda-dia-col';
    colFecha.innerHTML = `
      <span class="agenda-dia-sem">${escaparHTML(diaSem)}</span>
      <span class="agenda-dia-num">${escaparHTML(diaNum)}</span>
    `;

    const itemsEl = document.createElement('div');
    itemsEl.className = 'agenda-dia-items';

    evs.forEach(ev => {
      const btnEv = document.createElement('button');
      btnEv.type = 'button';
      btnEv.className = 'agenda-evento-card';

      const rangoHorario = ev.todoElDia
        ? 'Todo el día'
        : `${formatearHora(ev.inicio, false)}–${formatearHora(ev.fin, false)}`;

      btnEv.innerHTML = `
        <span class="agenda-evento-titulo">${escaparHTML(ev.titulo || 'Pedido sin título')}</span>
        <span class="agenda-evento-hora">${escaparHTML(rangoHorario)}</span>
      `;

      btnEv.addEventListener('click', () => {
        calFechaSeleccionada = key;
        abrirModalEvento(ev);
      });

      itemsEl.appendChild(btnEv);
    });

    filaEl.appendChild(colFecha);
    filaEl.appendChild(itemsEl);
    listaCont.appendChild(filaEl);
  });
}

function renderAgenda() {
  actualizarEstadoVistaAgenda();

  const grid = document.getElementById('cal-grid');
  const mesTitulo = document.getElementById('cal-mes-titulo');
  const estado = document.getElementById('agenda-estado');
  const datePicker = document.getElementById('cal-date-picker');
  if (!grid || !mesTitulo) return;

  if (estado) {
    estado.textContent = agendaUltimaSync
      ? `Última sincronización: ${agendaUltimaSync}`
      : 'Tocá "Actualizar" para traer los pedidos.';
  }

  const anio = calFechaVista.getFullYear();
  const mes = calFechaVista.getMonth();

  mesTitulo.textContent = calFechaVista.toLocaleDateString('es-AR', {
    month: 'long',
    year: 'numeric'
  });

  if (datePicker) {
    datePicker.value = calFechaSeleccionada;
  }

  const hoyKey = hoyISO();

  if (calTipoVista === 'agenda') {
    grid.innerHTML = '';
    renderAgendaListaApilada(anio, mes, hoyKey);
    return;
  }

  const listaCont = document.getElementById('cal-agenda-lista');
  if (listaCont) listaCont.innerHTML = '';

  const eventosPorDia = {};
  agendaEventos.forEach(ev => {
    const clave = fechaAISO(new Date(ev.inicio));
    if (!eventosPorDia[clave]) eventosPorDia[clave] = [];
    eventosPorDia[clave].push(ev);
  });

  const primerDiaMes = new Date(anio, mes, 1);
  const offsetInicio = (primerDiaMes.getDay() + 6) % 7;
  const diasEnMes = new Date(anio, mes + 1, 0).getDate();
  const totalCeldas = Math.ceil((offsetInicio + diasEnMes) / 7) * 7;

  grid.innerHTML = '';

  for (let i = 0; i < totalCeldas; i++) {
    const fechaCelda = new Date(anio, mes, 1 - offsetInicio + i);
    const key = fechaAISO(fechaCelda);
    const esOtroMes = fechaCelda.getMonth() !== mes;

    const celda = document.createElement('div');
    celda.className = 'cal-cell';
    if (esOtroMes) celda.classList.add('otro-mes');
    if (key === hoyKey) celda.classList.add('es-hoy');
    if (key === calFechaSeleccionada) celda.classList.add('seleccionada');

    const num = document.createElement('div');
    num.className = 'cal-day-num';
    num.textContent = String(fechaCelda.getDate());
    celda.appendChild(num);

    const eventosDia = eventosPorDia[key] || [];
    eventosDia.forEach(ev => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'cal-event-pill';
      const prefijoHora = ev.todoElDia ? '' : `${formatearHora(ev.inicio, false)} `;
      pill.textContent = `${prefijoHora}${ev.titulo || 'Pedido'}`;
      pill.title = ev.titulo || 'Pedido';
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        calFechaSeleccionada = key;
        abrirModalEvento(ev);
        renderAgenda();
      });
      celda.appendChild(pill);
    });

    celda.addEventListener('click', () => {
      calFechaSeleccionada = key;
      renderAgenda();
    });

    grid.appendChild(celda);
  }
}

document.getElementById('cal-prev')?.addEventListener('click', () => {
  calFechaVista.setMonth(calFechaVista.getMonth() - 1);
  renderAgenda();
});

document.getElementById('cal-next')?.addEventListener('click', () => {
  calFechaVista.setMonth(calFechaVista.getMonth() + 1);
  renderAgenda();
});

document.getElementById('cal-hoy')?.addEventListener('click', () => {
  const hoy = new Date();
  calFechaVista = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  calFechaSeleccionada = hoyISO();
  renderAgenda();
});

document.getElementById('cal-date-picker')?.addEventListener('change', (e) => {
  const f = parseFechaLocal(e.target.value);
  if (!f) return;
  calFechaVista = new Date(f.getFullYear(), f.getMonth(), 1);
  calFechaSeleccionada = e.target.value;
  renderAgenda();
});

function cargarAgendaJSONP(url, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const callbackName = `cbInflamundo_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement('script');

    const limpiar = () => {
      clearTimeout(timer);
      delete window[callbackName];
      script.remove();
    };

    const timer = setTimeout(() => {
      limpiar();
      reject(new Error('Tiempo de espera agotado al consultar Google Calendar'));
    }, timeoutMs);

    window[callbackName] = (data) => {
      limpiar();
      resolve(data);
    };

    script.onerror = () => {
      limpiar();
      reject(new Error('Error al cargar el script de Google Apps Script'));
    };

    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}callback=${encodeURIComponent(callbackName)}`;
    document.body.appendChild(script);
  });
}

async function sincronizarAgenda(silencioso = false) {
  const btn = document.getElementById('btn-sync-agenda');
  const btnPagos = document.getElementById('btn-sync-pagos');
  const estado = document.getElementById('agenda-estado');

  try {
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Cargando...';
    }
    if (btnPagos) {
      btnPagos.disabled = true;
      btnPagos.textContent = 'Cargando...';
    }
    if (estado && !silencioso) estado.textContent = 'Sincronizando con Google Calendar...';

    const data = await cargarAgendaJSONP(CALENDAR_API_URL);

    if (data && data.ok && Array.isArray(data.eventos)) {
      agendaEventos = data.eventos;
      agendaUltimaSync = new Date().toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });

      localStorage.setItem('inflamundo_agenda', JSON.stringify(agendaEventos));
      localStorage.setItem('inflamundo_agenda_sync', agendaUltimaSync);
      if (!silencioso) reproducirSonidoClick('normal');
      renderAgenda();
      renderPagosYGastos();
    } else {
      throw new Error('Respuesta inválida de Google Apps Script');
    }
  } catch (err) {
    console.error('Error al sincronizar agenda:', err);
    if (estado && !silencioso) {
      estado.textContent = 'No se pudo actualizar (mostrando copia guardada).';
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Actualizar';
    }
    if (btnPagos) {
      btnPagos.disabled = false;
      btnPagos.textContent = 'Actualizar';
    }
  }
}

document.getElementById('btn-sync-agenda')?.addEventListener('click', () => sincronizarAgenda(false));
document.getElementById('btn-sync-pagos')?.addEventListener('click', () => sincronizarAgenda(false));
document.getElementById('nav-agenda')?.addEventListener('click', () => sincronizarAgenda(true));
document.getElementById('nav-pagos')?.addEventListener('click', () => sincronizarAgenda(true));

// --- PAGOS Y GASTOS VINCULADOS A LA AGENDA ---
function formatearPlata(num) {
  return '$' + Number(num || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

function abrirModalPagoDesdeEvento(ev) {
  eventoPagoActual = ev;
  const backdrop = document.getElementById('pago-modal-backdrop');
  const info = document.getElementById('pago-modal-info');
  const medioEl = document.getElementById('pago-medio');
  const totalEl = document.getElementById('pago-total');
  const estadoEl = document.getElementById('pago-estado');
  const abonadoEl = document.getElementById('pago-abonado');
  const grupoAbonado = document.getElementById('grupo-monto-abonado');
  const btnBorrar = document.getElementById('btn-borrar-pago');

  if (!backdrop || !info) return;

  const fechaTxt = new Date(ev.inicio).toLocaleDateString('es-AR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit'
  });
  const horaTxt = ev.todoElDia ? 'Todo el día' : formatearHora(ev.inicio, false);
  info.textContent = `${ev.titulo || 'Alquiler sin título'}\n${fechaTxt} · ${horaTxt}${ev.ubicacion ? `\n${ev.ubicacion}` : ''}`;

  const evId = obtenerIdEventoAgenda(ev);
  const existente = pagos.find(p => p.eventoId === evId);

  if (existente) {
    medioEl.value = existente.medio || 'Efectivo';
    totalEl.value = existente.total;
    const esParcial = existente.abonado < existente.total;
    estadoEl.value = esParcial ? 'parcial' : 'total';
    grupoAbonado.style.display = esParcial ? 'flex' : 'none';
    abonadoEl.required = esParcial;
    abonadoEl.value = esParcial ? existente.abonado : '';
    btnBorrar.style.display = 'inline-flex';
  } else {
    medioEl.value = 'Efectivo';
    totalEl.value = '';
    estadoEl.value = 'total';
    grupoAbonado.style.display = 'none';
    abonadoEl.required = false;
    abonadoEl.value = '';
    btnBorrar.style.display = 'none';
  }

  backdrop.classList.add('open');
}

function cerrarModalPago() {
  eventoPagoActual = null;
  document.getElementById('pago-modal-backdrop')?.classList.remove('open');
}

document.getElementById('btn-cerrar-pago-modal')?.addEventListener('click', cerrarModalPago);
document.getElementById('pago-modal-backdrop')?.addEventListener('click', (e) => {
  if (e.target.id === 'pago-modal-backdrop') cerrarModalPago();
});

document.getElementById('pago-estado')?.addEventListener('change', (e) => {
  const grupoAbonado = document.getElementById('grupo-monto-abonado');
  const inputAbonado = document.getElementById('pago-abonado');
  const esParcial = e.target.value === 'parcial';

  if (grupoAbonado) grupoAbonado.style.display = esParcial ? 'flex' : 'none';
  if (inputAbonado) {
    inputAbonado.required = esParcial;
    if (!esParcial) inputAbonado.value = '';
  }
});

document.getElementById('form-pago-modal')?.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!eventoPagoActual) return;

  const medio = document.getElementById('pago-medio')?.value || 'Efectivo';
  const total = parseFloat(document.getElementById('pago-total')?.value || 0);
  const estado = document.getElementById('pago-estado')?.value || 'total';
  const abonadoInput = parseFloat(document.getElementById('pago-abonado')?.value || 0);

  if (isNaN(total) || total <= 0) return;

  const abonado = estado === 'total' ? total : Math.min(Math.max(0, abonadoInput), total);
  const evId = obtenerIdEventoAgenda(eventoPagoActual);
  const idx = pagos.findIndex(p => p.eventoId === evId);

  const registro = {
    id: idx >= 0 ? pagos[idx].id : Date.now(),
    eventoId: evId,
    eventoFecha: eventoPagoActual.inicio,
    fechaRegistro: new Date().toISOString(),
    cliente: eventoPagoActual.titulo || 'Alquiler sin título',
    medio,
    total,
    abonado,
    completo: abonado >= total
  };

  if (idx >= 0) {
    pagos[idx] = registro;
  } else {
    pagos.unshift(registro);
  }

  reproducirSonidoClick('normal');
  cerrarModalPago();
  guardarPagos();
});

document.getElementById('btn-borrar-pago')?.addEventListener('click', () => {
  if (!eventoPagoActual) return;
  const evId = obtenerIdEventoAgenda(eventoPagoActual);
  if (!confirm('¿Quitar el registro de pago de este alquiler?')) return;
  pagos = pagos.filter(p => p.eventoId !== evId);
  reproducirSonidoClick('normal');
  cerrarModalPago();
  guardarPagos();
});

document.querySelectorAll('.periodo-btn[data-filtro]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.periodo-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    filtroPeriodo = btn.dataset.filtro || 'todos';

    const labels = {
      todos: 'Todos los eventos',
      hoy: 'Hoy',
      manana: 'Mañana',
      semana: 'Esta semana'
    };
    const tag = document.getElementById('pagos-rango-label');
    if (tag) tag.textContent = labels[filtroPeriodo] || 'Todos los eventos';

    reproducirSonidoClick('normal');
    renderPagosYGastos();
  });
});

document.getElementById('form-gasto')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const concepto = document.getElementById('gasto-concepto')?.value.trim();
  const monto = parseFloat(document.getElementById('gasto-monto')?.value || 0);
  const medio = document.getElementById('gasto-medio')?.value || 'Efectivo';

  if (!concepto || isNaN(monto) || monto <= 0) return;

  gastos.unshift({
    id: Date.now(),
    fecha: new Date().toISOString(),
    concepto,
    monto,
    medio
  });

  e.target.reset();
  reproducirSonidoClick('normal');
  guardarGastos();
});

function coincideConFiltroPeriodo(fechaInput) {
  if (filtroPeriodo === 'todos') return true;
  if (!fechaInput) return false;

  const f = new Date(fechaInput);
  if (isNaN(f.getTime())) return false;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const fDia = new Date(f.getFullYear(), f.getMonth(), f.getDate());
  const diffDias = Math.round((fDia - hoy) / (1000 * 60 * 60 * 24));

  if (filtroPeriodo === 'hoy') return diffDias === 0;
  if (filtroPeriodo === 'manana') return diffDias === 1;
  if (filtroPeriodo === 'semana') return diffDias >= 0 && diffDias <= 6;
  return true;
}

function renderPagosYGastos() {
  const contAgenda = document.getElementById('lista-pagos-agenda');
  const contGastos = document.getElementById('lista-gastos');
  const estadoPagos = document.getElementById('pagos-agenda-estado');
  if (!contAgenda || !contGastos) return;

  if (estadoPagos) {
    estadoPagos.textContent = agendaEventos.length > 0
      ? `${agendaEventos.length} eventos cargados desde la Agenda.`
      : 'La Agenda no tiene eventos cargados. Tocá "Actualizar".';
  }

  const eventosEnRango = agendaEventos
    .filter(ev => coincideConFiltroPeriodo(ev.inicio))
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));

  contAgenda.innerHTML = '';
  if (eventosEnRango.length === 0) {
    contAgenda.innerHTML = '<p class="empty-msg">No hay alquileres en este filtro. Probá tocar "Todos" o "Actualizar".</p>';
  } else {
    const hoyKey = hoyISO();
    const grupos = new Map();

    eventosEnRango.forEach(ev => {
      const key = fechaAISO(new Date(ev.inicio));
      if (!grupos.has(key)) grupos.set(key, []);
      grupos.get(key).push(ev);
    });

    grupos.forEach((evs, key) => {
      const fechaObj = parseFechaLocal(key);
      const esHoy = key === hoyKey;
      const diaNum = fechaObj ? String(fechaObj.getDate()) : key.slice(-2);
      const diaSem = fechaObj
        ? fechaObj.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')
        : '';

      const filaEl = document.createElement('div');
      filaEl.className = `agenda-dia-fila ${esHoy ? 'es-hoy' : ''}`;

      const colFecha = document.createElement('div');
      colFecha.className = 'agenda-dia-col';
      colFecha.innerHTML = `
        <span class="agenda-dia-sem">${escaparHTML(diaSem)}</span>
        <span class="agenda-dia-num">${escaparHTML(diaNum)}</span>
      `;

      const itemsEl = document.createElement('div');
      itemsEl.className = 'agenda-dia-items';

      evs.forEach(ev => {
        const evId = obtenerIdEventoAgenda(ev);
        const pago = pagos.find(p => p.eventoId === evId);
        const rangoHorario = ev.todoElDia
          ? 'Todo el día'
          : `${formatearHora(ev.inicio, false)}–${formatearHora(ev.fin, false)}`;

        let claseEstado = '';
        let subTexto = rangoHorario;

        if (pago) {
          const resta = Math.max(0, pago.total - pago.abonado);
          if (resta > 0) {
            claseEstado = 'pago-parcial';
            subTexto = `${rangoHorario} · Parcial: ${formatearPlata(pago.abonado)} / ${formatearPlata(pago.total)}`;
          } else {
            claseEstado = 'pago-ok';
            subTexto = `${rangoHorario} · Pagado (${escaparHTML(pago.medio)}) ${formatearPlata(pago.abonado)}`;
          }
        }

        const btnEv = document.createElement('button');
        btnEv.type = 'button';
        btnEv.className = `agenda-evento-card ${claseEstado}`;
        btnEv.innerHTML = `
          <span class="agenda-evento-titulo">${escaparHTML(ev.titulo || 'Alquiler sin título')}</span>
          <span class="agenda-evento-hora">${subTexto}</span>
        `;

        btnEv.addEventListener('click', () => abrirModalPagoDesdeEvento(ev));
        itemsEl.appendChild(btnEv);
      });

      filaEl.appendChild(colFecha);
      filaEl.appendChild(itemsEl);
      contAgenda.appendChild(filaEl);
    });
  }

  // Totales de pagos registrados en el período
  let ingTotal = 0;
  let ingEfectivo = 0;
  let ingTransf = 0;
  let saldoPendiente = 0;

  pagos.forEach(p => {
    if (coincideConFiltroPeriodo(p.eventoFecha || p.fechaRegistro)) {
      ingTotal += p.abonado;
      if (p.medio === 'Efectivo') ingEfectivo += p.abonado;
      else ingTransf += p.abonado;
      saldoPendiente += Math.max(0, p.total - p.abonado);
    }
  });

  // Gastos en el período
  const gastosFiltrados = gastos.filter(g => coincideConFiltroPeriodo(g.fecha));

  let totalGastos = 0;
  contGastos.innerHTML = '';

  if (gastosFiltrados.length === 0) {
    contGastos.innerHTML = '<p class="empty-msg">No hay gastos registrados en este período.</p>';
  } else {
    gastosFiltrados.forEach(g => {
      totalGastos += g.monto;
      const fechaTxt = new Date(g.fecha).toLocaleString('es-AR', {
        day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
      });

      const el = document.createElement('div');
      el.className = 'item-card borde-urg-alta';
      el.innerHTML = `
        <div class="item-top" style="align-items:center;">
          <div>
            <strong>${escaparHTML(g.concepto)}</strong>
            <div class="item-meta">${escaparHTML(g.medio)} · ${fechaTxt}</div>
          </div>
          <strong style="color:#d44c47;">-${formatearPlata(g.monto)}</strong>
        </div>
      `;

      agregarEventoLongPress(el, () => {
        if (confirm(`¿Eliminar el gasto "${g.concepto}"?`)) {
          gastos = gastos.filter(item => item.id !== g.id);
          guardarGastos();
        }
      });

      contGastos.appendChild(el);
    });
  }

  document.getElementById('count-gastos').textContent = String(gastosFiltrados.length);
  document.getElementById('total-ingresos').textContent = formatearPlata(ingTotal);
  document.getElementById('detalle-ingresos').textContent = `Ef: ${formatearPlata(ingEfectivo)} · Transf: ${formatearPlata(ingTransf)}`;
  document.getElementById('total-gastos').textContent = formatearPlata(totalGastos);
  document.getElementById('detalle-gastos').textContent = `${gastosFiltrados.length} ${gastosFiltrados.length === 1 ? 'constancia' : 'constancias'}`;
  document.getElementById('total-neto').textContent = formatearPlata(ingTotal - totalGastos);
  document.getElementById('detalle-pendiente').textContent = saldoPendiente > 0
    ? `Pendiente por cobrar: ${formatearPlata(saldoPendiente)}`
    : 'Sin saldos pendientes';

  renderGraficoEvolucion();
}

// --- GRÁFICO Y REPERTORIO (MESES / SEMANAS) ---
function obtenerInicioSemana(fecha) {
  const f = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const dia = (f.getDay() + 6) % 7; // Lunes = 0
  f.setDate(f.getDate() - dia);
  f.setHours(0, 0, 0, 0);
  return f;
}

function resumirPeriodo(inicioMs, finMs) {
  let monto = 0;
  let cant = 0;
  pagos.forEach(p => {
    const t = new Date(p.eventoFecha || p.fechaRegistro).getTime();
    if (!isNaN(t) && t >= inicioMs && t < finMs) {
      monto += Number(p.abonado || 0);
      cant += 1;
    }
  });
  return { monto, cant };
}

function renderGraficoEvolucion() {
  const cont = document.getElementById('chart-barras');
  const titulo = document.getElementById('chart-periodo-titulo');
  const elMonto = document.getElementById('chart-total-monto');
  const elCant = document.getElementById('chart-total-cant');
  const elVar = document.getElementById('chart-variacion');
  const elVarSub = document.getElementById('chart-variacion-sub');
  if (!cont || !titulo) return;

  const hoy = new Date();
  const barras = [];

  if (chartModo === 'mes') {
    const refMes = new Date(hoy.getFullYear(), hoy.getMonth() + chartOffset, 1);
    titulo.textContent = refMes.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

    for (let i = 5; i >= 0; i--) {
      const inicio = new Date(refMes.getFullYear(), refMes.getMonth() - i, 1);
      const fin = new Date(refMes.getFullYear(), refMes.getMonth() - i + 1, 1);
      const res = resumirPeriodo(inicio.getTime(), fin.getTime());
      barras.push({
        label: inicio.toLocaleDateString('es-AR', { month: 'short' }).replace('.', ''),
        monto: res.monto,
        cant: res.cant,
        esActual: i === 0
      });
    }
  } else {
    const inicioBase = obtenerInicioSemana(hoy);
    inicioBase.setDate(inicioBase.getDate() + chartOffset * 7);
    const finBase = new Date(inicioBase);
    finBase.setDate(finBase.getDate() + 6);

    const fmtCorto = f => `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}`;
    titulo.textContent = `${fmtCorto(inicioBase)} al ${fmtCorto(finBase)}`;

    for (let i = 5; i >= 0; i--) {
      const inicio = new Date(inicioBase);
      inicio.setDate(inicio.getDate() - i * 7);
      const fin = new Date(inicio);
      fin.setDate(fin.getDate() + 7);
      const res = resumirPeriodo(inicio.getTime(), fin.getTime());
      barras.push({
        label: fmtCorto(inicio),
        monto: res.monto,
        cant: res.cant,
        esActual: i === 0
      });
    }
  }

  const actual = barras[barras.length - 1];
  const anterior = barras[barras.length - 2];

  elMonto.textContent = formatearPlata(actual.monto);
  elCant.textContent = `${actual.cant} ${actual.cant === 1 ? 'alquiler pago' : 'alquileres pagos'}`;

  elVar.classList.remove('var-sube', 'var-baja');
  if (anterior.monto === 0 && actual.monto === 0) {
    elVar.textContent = '0%';
    elVarSub.textContent = 'Sin movimiento';
  } else if (anterior.monto === 0 && actual.monto > 0) {
    elVar.textContent = '+100%';
    elVar.classList.add('var-sube');
    elVarSub.textContent = 'vs. período anterior ($0)';
  } else {
    const pct = Math.round(((actual.monto - anterior.monto) / anterior.monto) * 100);
    elVar.textContent = `${pct > 0 ? '+' : ''}${pct}%`;
    if (pct > 0) elVar.classList.add('var-sube');
    if (pct < 0) elVar.classList.add('var-baja');
    elVarSub.textContent = `vs. ${formatearPlata(anterior.monto)} ant.`;
  }

  const maxMonto = Math.max(...barras.map(b => b.monto), 1);
  cont.innerHTML = barras.map(b => {
    const altura = b.monto > 0 ? Math.max(8, Math.round((b.monto / maxMonto) * 100)) : 3;
    const valCorto = b.monto >= 1000 ? `$${Math.round(b.monto / 1000)}k` : (b.monto > 0 ? `$${b.monto}` : '');
    return `
      <div class="chart-col ${b.esActual ? 'es-actual' : ''}" title="${b.label}: ${formatearPlata(b.monto)} (${b.cant})">
        <span class="chart-val">${valCorto}</span>
        <div class="chart-bar-track">
          <div class="chart-bar" style="height:${altura}%"></div>
        </div>
        <span class="chart-lbl">${b.label}</span>
      </div>
    `;
  }).join('');
}

document.getElementById('chart-modo-mes')?.addEventListener('click', () => {
  chartModo = 'mes';
  chartOffset = 0;
  document.getElementById('chart-modo-mes')?.classList.add('active');
  document.getElementById('chart-modo-semana')?.classList.remove('active');
  reproducirSonidoClick('normal');
  renderGraficoEvolucion();
});

document.getElementById('chart-modo-semana')?.addEventListener('click', () => {
  chartModo = 'semana';
  chartOffset = 0;
  document.getElementById('chart-modo-semana')?.classList.add('active');
  document.getElementById('chart-modo-mes')?.classList.remove('active');
  reproducirSonidoClick('normal');
  renderGraficoEvolucion();
});

document.getElementById('chart-prev')?.addEventListener('click', () => {
  chartOffset -= 1;
  renderGraficoEvolucion();
});

document.getElementById('chart-next')?.addEventListener('click', () => {
  chartOffset += 1;
  renderGraficoEvolucion();
});

document.getElementById('chart-hoy')?.addEventListener('click', () => {
  chartOffset = 0;
  renderGraficoEvolucion();
});

function marcarIngreso(id) {
  reproducirSonidoClick('normal');
  const p = personal.find(item => item.id === id);
  if (!p) return;
  p.estado = 'trabajando';
  p.horaIngreso = new Date().toISOString();
  guardarPersonal();
}

function marcarEgreso(id) {
  reproducirSonidoClick('normal');
  const p = personal.find(item => item.id === id);
  if (!p || !p.horaIngreso) return;
  const diffMins = Math.max(0, Math.floor((Date.now() - new Date(p.horaIngreso)) / 60000));
  p.estado = 'fuera';
  p.ultimoTiempo = `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
  p.horaIngreso = null;
  guardarPersonal();
}

// --- FORMULARIOS ---
document.getElementById('form-inflable')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('nombre');
  const ubSelect = document.getElementById('ubicacion-inflable');
  if (!input?.value.trim()) return;

  const ubicacion = ubSelect?.value || 'Galpón';
  inflables.push({
    id: Date.now(),
    nombre: input.value.trim(),
    ubicacion,
    estado: ubicacion === 'Lavadero' ? 'por_limpiar' : 'limpio',
    urgente: false,
    ultimoUso: hoyISO()
  });
  input.value = '';
  guardar();
});

document.getElementById('form-turbina')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nom = document.getElementById('nombre-turbina');
  const cant = document.getElementById('cantidad-turbina');
  if (!nom?.value.trim() || !cant?.value) return;
  turbinas.push({ id: Date.now(), nombre: nom.value.trim(), total: parseInt(cant.value, 10), usados: 0 });
  nom.value = '';
  cant.value = '';
  guardarTurbinas();
});

document.getElementById('form-cable')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nom = document.getElementById('nombre-cable');
  const cant = document.getElementById('cantidad-cable');
  if (!nom?.value.trim() || !cant?.value) return;
  cables.push({ id: Date.now(), nombre: nom.value.trim(), total: parseInt(cant.value, 10), usados: 0 });
  nom.value = '';
  cant.value = '';
  guardarCables();
});

document.getElementById('form-puff-gazebo')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nom = document.getElementById('nombre-puff-gazebo');
  const cant = document.getElementById('cantidad-puff-gazebo');
  if (!nom?.value.trim() || !cant?.value) return;
  puffsGazebos.push({ id: Date.now(), nombre: nom.value.trim(), total: parseInt(cant.value, 10), usados: 0 });
  nom.value = '';
  cant.value = '';
  guardarPuffsGazebos();
});

document.getElementById('form_tarea')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('input_tarea');
  const fecha = document.getElementById('fecha_tarea');
  const urg = document.getElementById('urgencia_tarea');
  if (!input?.value.trim()) return;

  tareas.push({
    id: Date.now(),
    texto: input.value.trim(),
    fechaLimite: fecha?.value || '',
    urgencia: urg?.value || 'media',
    hecha: false
  });

  input.value = '';
  if (fecha) fecha.value = '';
  if (urg) urg.value = 'media';
  guardarTareas();
});

document.getElementById('form-vehiculo')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('nombre-vehiculo');
  if (!input?.value.trim()) return;
  vehiculos.push({ id: Date.now(), nombre: input.value.trim(), fechaAceite: '', fechaVtv: '', fechaGas: '' });
  input.value = '';
  guardarVehiculos();
});

document.getElementById('form-personal')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('nombre-personal');
  if (!input?.value.trim()) return;
  personal.push({ id: Date.now(), nombre: input.value.trim(), estado: 'fuera', horaIngreso: null, ultimoTiempo: null });
  input.value = '';
  guardarPersonal();
});

// --- BACKUP JSON ---
document.getElementById('btn-exportar')?.addEventListener('click', () => {
  const payload = {
    exportadoEn: new Date().toISOString(),
    inflamundo_data: inflables,
    inflamundo_tareas: tareas,
    inflamundo_vehiculos: vehiculos,
    inflamundo_personal: personal,
    inflamundo_turbinas: turbinas,
    inflamundo_cables: cables,
    inflamundo_puffs_gazebos: puffsGazebos,
    inflamundo_pagos: pagos,
    inflamundo_gastos: gastos
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `inflamundo-backup-${hoyISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('input-importar')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!confirm('Esto reemplazará los datos actuales con el archivo seleccionado. ¿Continuar?')) return;

      if (Array.isArray(data.inflamundo_data)) localStorage.setItem('inflamundo_data', JSON.stringify(data.inflamundo_data));
      if (Array.isArray(data.inflamundo_tareas)) localStorage.setItem('inflamundo_tareas', JSON.stringify(data.inflamundo_tareas));
      if (Array.isArray(data.inflamundo_vehiculos)) localStorage.setItem('inflamundo_vehiculos', JSON.stringify(data.inflamundo_vehiculos));
      if (Array.isArray(data.inflamundo_personal)) localStorage.setItem('inflamundo_personal', JSON.stringify(data.inflamundo_personal));
      if (Array.isArray(data.inflamundo_turbinas)) localStorage.setItem('inflamundo_turbinas', JSON.stringify(data.inflamundo_turbinas));
      if (Array.isArray(data.inflamundo_cables)) localStorage.setItem('inflamundo_cables', JSON.stringify(data.inflamundo_cables));
      if (Array.isArray(data.inflamundo_puffs_gazebos)) localStorage.setItem('inflamundo_puffs_gazebos', JSON.stringify(data.inflamundo_puffs_gazebos));
      if (Array.isArray(data.inflamundo_pagos)) localStorage.setItem('inflamundo_pagos', JSON.stringify(data.inflamundo_pagos));
      if (Array.isArray(data.inflamundo_gastos)) localStorage.setItem('inflamundo_gastos', JSON.stringify(data.inflamundo_gastos));

      location.reload();
    } catch (err) {
      alert('El archivo JSON no es válido.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// --- SERVICE WORKER ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => console.error('SW error:', err));
  });
}

// --- INICIO ---
render();
renderStockGenerico(puffsGazebos, 'lista-puffs-gazebos', '🎪', 'No hay puffs ni gazebos registrados.', guardarPuffsGazebos, 'puff');
renderStockGenerico(turbinas, 'lista-turbinas', '💨', 'No hay turbinas registradas.', guardarTurbinas, 'turbina');
renderStockGenerico(cables, 'lista-cables', '🔌', 'No hay cables registrados.', guardarCables, 'cable');
renderResumenInicio();
renderTareas();
renderVehiculos();
renderPersonal();
renderAgenda();
renderPagosYGastos();
