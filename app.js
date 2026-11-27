// --- CARGA DE DATOS INICIALES SEGURA ---
function cargarStorage(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave)) || [];
  } catch (e) {
    console.error(`Error al cargar ${clave}:`, e);
    return [];
  }
}

let inflables = cargarStorage('inflamundo_data');
let tareas = cargarStorage('inflamundo_tareas');
let vehiculos = cargarStorage('inflamundo_vehiculos');
let personal = cargarStorage('inflamundo_personal');
let turbinas = cargarStorage('inflamundo_turbinas');
let cables = cargarStorage('inflamundo_cables');
let puffsGazebos = cargarStorage('inflamundo_puffs_gazebos');

// --- FUNCIONES DE GUARDADO ---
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
  renderTurbinas();
  renderResumenInicio();
}

function guardarCables() {
  localStorage.setItem('inflamundo_cables', JSON.stringify(cables));
  renderCables();
  renderResumenInicio();
}

function guardarPuffsGazebos() {
  localStorage.setItem('inflamundo_puffs_gazebos', JSON.stringify(puffsGazebos));
  renderPuffsGazebos();
  renderResumenInicio();
}

// --- UTILIDADES Y NAVEGACIÓN ---
function calcularDiasDiferencia(fechaLimiteStr) {
  if (!fechaLimiteStr) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  
  const partes = fechaLimiteStr.split('-');
  const limite = new Date(partes[0], partes[1] - 1, partes[2]);
  
  const diffMs = limite - hoy;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function navegarA(paginaId) {
  const paginas = document.querySelectorAll('.pagina');
  paginas.forEach(pag => pag.classList.remove('active'));

  const botones = document.querySelectorAll('.btn-nav-item');
  botones.forEach(btn => btn.classList.remove('active'));

  const paginaDestino = document.getElementById(`pag-${paginaId}`);
  if (paginaDestino) paginaDestino.classList.add('active');

  const botonDestino = document.getElementById(`btn-${paginaId}`);
  if (botonDestino) botonDestino.classList.add('active');
}

// --- SONIDO DE CLICK MEJORADO ---
function reproducirSonidoClick(tipo = 'normal') {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const frecuencia = tipo === 'urgente' ? 800 : 400;
    osc.frequency.setValueAtTime(frecuencia, ctx.currentTime);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch (e) {}
}

// --- LONG PRESS PARA ELIMINAR ELEMENTOS ---
function agregarEventoLongPress(elemento, callback) {
  let timer = null;

  const iniciar = (e) => {
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
    timer = setTimeout(() => {
      callback();
    }, 1000);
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

// --- RESUMEN GENERAL EN LA PÁGINA PRINCIPAL ---
function renderResumenInicio() {
  const cont = document.getElementById('resumen-puffs-gazebos');
  if (!cont) return;

  const puffsEnUso = puffsGazebos.filter(i => (i.usados || 0) > 0);
  const turbinasEnUso = turbinas.filter(i => (i.usados || 0) > 0);
  const cablesEnUso = cables.filter(i => (i.usados || 0) > 0);

  if (puffsEnUso.length === 0 && turbinasEnUso.length === 0 && cablesEnUso.length === 0) {
    cont.innerHTML = '';
    return;
  }

  let listaElementos = [];

  puffsEnUso.forEach(i => listaElementos.push(`<strong>${i.usados} ${i.nombre}</strong>`));
  turbinasEnUso.forEach(i => listaElementos.push(`<strong>${i.usados} ${i.nombre}</strong>`));
  cablesEnUso.forEach(i => listaElementos.push(`<strong>${i.usados} ${i.nombre}</strong>`));

  cont.innerHTML = `
    <div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 12px 16px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 16px;">
      <div>
        <span style="font-size: 16px;">📦</span> <span>En uso actualmente: ${listaElementos.join(', ')}</span>
      </div>
      <button style="background: #d97706; color: white; border: none; padding: 6px 12px; border-radius: 6px; font-size: 12px; cursor: pointer; font-weight: 600;" onclick="reiniciarUsosGenerales()">
        Resetear Todos los Usos
      </button>
    </div>
  `;
}

function reiniciarUsosGenerales() {
  reproducirSonidoClick('normal');
  puffsGazebos.forEach(i => i.usados = 0);
  turbinas.forEach(i => i.usados = 0);
  cables.forEach(i => i.usados = 0);

  localStorage.setItem('inflamundo_puffs_gazebos', JSON.stringify(puffsGazebos));
  localStorage.setItem('inflamundo_turbinas', JSON.stringify(turbinas));
  localStorage.setItem('inflamundo_cables', JSON.stringify(cables));

  renderPuffsGazebos();
  renderTurbinas();
  renderCables();
  renderResumenInicio();
}

// --- FUNCIONES GENÉRICAS DE MANEJO DE STOCK ---
function ajustarUsoItem(lista, id, cambio, guardarFn) {
  reproducirSonidoClick('normal');
  const item = lista.find(i => i.id === id);
  if (item) {
    const nuevoUso = (item.usados || 0) + cambio;
    if (nuevoUso >= 0 && nuevoUso <= item.total) {
      item.usados = nuevoUso;
      guardarFn();
    }
  }
}

function devolverParcialItem(lista, id, guardarFn) {
  const item = lista.find(i => i.id === id);
  if (!item || !item.usados) return;

  const respuesta = prompt(`¿Cuántos "${item.nombre}" devolviste al galpón? (Actualmente en uso: ${item.usados})`, item.usados);
  if (respuesta === null) return;

  const cantidadDevuelta = parseInt(respuesta, 10);
  if (!isNaN(cantidadDevuelta) && cantidadDevuelta > 0) {
    if (cantidadDevuelta > item.usados) {
      alert(`No podés devolver más de los que están en uso (${item.usados}).`);
      return;
    }
    reproducirSonidoClick('normal');
    item.usados -= cantidadDevuelta;
    guardarFn();
  }
}

function devolverTodoItem(lista, id, guardarFn) {
  reproducirSonidoClick('normal');
  const item = lista.find(i => i.id === id);
  if (item) {
    item.usados = 0;
    guardarFn();
  }
}

// --- RENDERIZADO DE PUFFS Y GAZEBOS ---
function renderPuffsGazebos() {
  const cont = document.getElementById('lista-puffs-gazebos');
  if (!cont) return;
  cont.innerHTML = '';

  if (puffsGazebos.length === 0) {
    cont.innerHTML = '<p style="color: #6b7280;">No hay puffs ni gazebos registrados.</p>';
    return;
  }

  puffsGazebos.forEach(item => {
    const usados = item.usados || 0;
    const disponibles = item.total - usados;
    const el = document.createElement('div');
    el.className = 'item-card';
    el.style = 'display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; padding: 10px; border: 1px solid #e5e7eb; border-radius: 8px;';
    
    el.innerHTML = `
      <div>
        <strong>🎪 ${item.nombre}</strong>
        <div style="font-size: 13px; color: #4b5563; margin-top: 2px;">
          Total: <strong>${item.total}</strong> | Disponibles: <strong style="color: #10b981;">${disponibles}</strong> | En uso: <strong style="color: #d97706;">${usados}</strong>
        </div>
      </div>
      <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
        <button style="background:#ef4444; color:white; border:none; width:32px; height:32px; border-radius:6px; font-weight:bold; cursor:pointer;" onclick="ajustarUsoItem(puffsGazebos, ${item.id}, -1, guardarPuffsGazebos)">-</button>
        <span style="font-weight:bold; width: 24px; text-align:center;">${usados}</span>
        <button style="background:#10b981; color:white; border:none; width:32px; height:32px; border-radius:6px; font-weight:bold; cursor:pointer;" onclick="ajustarUsoItem(puffsGazebos, ${item.id}, 1, guardarPuffsGazebos)">+</button>
        
        ${usados > 0 ? `
          <button style="background:#2563eb; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;" onclick="devolverParcialItem(puffsGazebos, ${item.id}, guardarPuffsGazebos)">↩ Devolver</button>
          <button style="background:#059669; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;" onclick="devolverTodoItem(puffsGazebos, ${item.id}, guardarPuffsGazebos)">✓ Todo</button>
        ` : ''}
      </div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Eliminar "${item.nombre}"?`)) {
        puffsGazebos = puffsGazebos.filter(i => i.id !== item.id);
        guardarPuffsGazebos();
      }
    });

    cont.appendChild(el);
  });
}

// --- RENDERIZADO DE TURBINAS (AHORA IDÉNTICO A PUFFS Y GAZEBOS) ---
function renderTurbinas() {
  const cont = document.getElementById('lista-turbinas');
  if (!cont) return;
  cont.innerHTML = '';

  if (turbinas.length === 0) {
    cont.innerHTML = '<p style="color: #6b7280;">No hay turbinas registradas.</p>';
    return;
  }

  turbinas.forEach(item => {
    const usados = item.usados || 0;
    const disponibles = item.total - usados;
    const el = document.createElement('div');
    el.className = 'item-card';
    el.style = 'display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; padding: 10px; border: 1px solid #e5e7eb; border-radius: 8px;';
    
    el.innerHTML = `
      <div>
        <strong>💨 ${item.nombre}</strong>
        <div style="font-size: 13px; color: #4b5563; margin-top: 2px;">
          Total: <strong>${item.total}</strong> | Disponibles: <strong style="color: #10b981;">${disponibles}</strong> | En uso: <strong style="color: #d97706;">${usados}</strong>
        </div>
      </div>
      <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
        <button style="background:#ef4444; color:white; border:none; width:32px; height:32px; border-radius:6px; font-weight:bold; cursor:pointer;" onclick="ajustarUsoItem(turbinas, ${item.id}, -1, guardarTurbinas)">-</button>
        <span style="font-weight:bold; width: 24px; text-align:center;">${usados}</span>
        <button style="background:#10b981; color:white; border:none; width:32px; height:32px; border-radius:6px; font-weight:bold; cursor:pointer;" onclick="ajustarUsoItem(turbinas, ${item.id}, 1, guardarTurbinas)">+</button>
        
        ${usados > 0 ? `
          <button style="background:#2563eb; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;" onclick="devolverParcialItem(turbinas, ${item.id}, guardarTurbinas)">↩ Devolver</button>
          <button style="background:#059669; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;" onclick="devolverTodoItem(turbinas, ${item.id}, guardarTurbinas)">✓ Todo</button>
        ` : ''}
      </div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Eliminar la turbina "${item.nombre}"?`)) {
        turbinas = turbinas.filter(t => t.id !== item.id);
        guardarTurbinas();
      }
    });

    cont.appendChild(el);
  });
}

// --- RENDERIZADO DE CABLES (AHORA IDÉNTICO A PUFFS Y GAZEBOS) ---
function renderCables() {
  const cont = document.getElementById('lista-cables');
  if (!cont) return;
  cont.innerHTML = '';

  if (cables.length === 0) {
    cont.innerHTML = '<p style="color: #6b7280;">No hay cables registrados.</p>';
    return;
  }

  cables.forEach(item => {
    const usados = item.usados || 0;
    const disponibles = item.total - usados;
    const el = document.createElement('div');
    el.className = 'item-card';
    el.style = 'display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; padding: 10px; border: 1px solid #e5e7eb; border-radius: 8px;';
    
    el.innerHTML = `
      <div>
        <strong>🔌 ${item.nombre}</strong>
        <div style="font-size: 13px; color: #4b5563; margin-top: 2px;">
          Total: <strong>${item.total}</strong> | Disponibles: <strong style="color: #10b981;">${disponibles}</strong> | En uso: <strong style="color: #d97706;">${usados}</strong>
        </div>
      </div>
      <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
        <button style="background:#ef4444; color:white; border:none; width:32px; height:32px; border-radius:6px; font-weight:bold; cursor:pointer;" onclick="ajustarUsoItem(cables, ${item.id}, -1, guardarCables)">-</button>
        <span style="font-weight:bold; width: 24px; text-align:center;">${usados}</span>
        <button style="background:#10b981; color:white; border:none; width:32px; height:32px; border-radius:6px; font-weight:bold; cursor:pointer;" onclick="ajustarUsoItem(cables, ${item.id}, 1, guardarCables)">+</button>
        
        ${usados > 0 ? `
          <button style="background:#2563eb; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;" onclick="devolverParcialItem(cables, ${item.id}, guardarCables)">↩ Devolver</button>
          <button style="background:#059669; color:white; border:none; padding:6px 10px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;" onclick="devolverTodoItem(cables, ${item.id}, guardarCables)">✓ Todo</button>
        ` : ''}
      </div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Eliminar el cable "${item.nombre}"?`)) {
        cables = cables.filter(c => c.id !== item.id);
        guardarCables();
      }
    });

    cont.appendChild(el);
  });
}

// --- RENDER DE INFLABLES ---
function render() {
  const contLimpieza = document.getElementById('lista-limpieza');
  const contInactivos = document.getElementById('lista-inactivos');
  const contInventario = document.getElementById('lista-inventario');

  if (contLimpieza) contLimpieza.innerHTML = '';
  if (contInactivos) contInactivos.innerHTML = '';
  if (contInventario) contInventario.innerHTML = '';

  const inflablesOrdenados = [...inflables].sort((a, b) => (b.urgente ? 1 : 0) - (a.urgente ? 1 : 0));

  inflablesOrdenados.forEach(item => {
    const diffMs = new Date() - new Date(item.ultimoUso);
    const diasUso = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const esInactivo = diasUso >= 15;
    const estaEnUso = item.estado === 'por_limpiar';

    const cardInv = document.createElement('div');
    cardInv.className = `item-card ${item.urgente ? 'estado-urgente' : ''}`;
    
    const btnUsadoColor = estaEnUso ? '#6b7280' : '#10b981'; 
    const btnUsadoTexto = estaEnUso ? '✓ Usado' : '⚡ Usado';

    cardInv.innerHTML = `
      <div>
        <strong>${item.nombre}</strong>
        ${item.urgente ? '<span class="badge badge-urgente">⚠️ Urgente</span>' : ''}
        ${esInactivo ? '<span class="badge badge-inactivo">15+ días sin uso</span>' : ''}
        <div style="font-size: 12px; color: #6b7280; margin-top: 2px;">Último uso: hace ${diasUso} días</div>
      </div>
      <div style="display: flex; gap: 8px; align-items: center; margin-top: 8px;">
        <button style="background:${btnUsadoColor}; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer; font-weight:600;" onclick="marcarUso(${item.id})">
          ${btnUsadoTexto}
        </button>
        <button style="background:${item.urgente ? '#ca8a04' : '#eab308'}; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer; font-weight:bold;" onclick="toggleUrgente(${item.id})">
          ${item.urgente ? 'Quitar Urgente' : '⚠️ Urgente'}
        </button>
      </div>
    `;

    agregarEventoLongPress(cardInv, () => {
      if (confirm(`¿Querés eliminar el inflable "${item.nombre}"?`)) {
        inflables = inflables.filter(i => i.id !== item.id);
        guardar();
      }
    });

    if (contInventario) contInventario.appendChild(cardInv);

    if (item.estado === 'por_limpiar') {
      const cardLimp = document.createElement('div');
      cardLimp.className = `item-card ${item.urgente ? 'estado-urgente' : ''}`;
      cardLimp.innerHTML = `
        <div>
          <strong>${item.nombre}</strong>
          ${item.urgente ? '<span class="badge badge-urgente">⚠️ Prioridad Alta</span>' : ''}
          <div style="font-size: 12px; color: #6b7280; margin-top: 2px;">Último uso: hace ${diasUso} días</div>
        </div>
        <div style="margin-top: 8px;">
          <button style="background:#10b981; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer; font-weight:600;" onclick="marcarLimpio(${item.id})">
            ✓ Marcar Limpio
          </button>
        </div>
      `;
      if (contLimpieza) contLimpieza.appendChild(cardLimp);
    }

    if (esInactivo && contInactivos) {
      const cardInact = document.createElement('div');
      cardInact.className = 'item-card';
      cardInact.innerHTML = `
        <div>
          <strong>${item.nombre}</strong>
          <span class="badge badge-inactivo">15+ días sin uso</span>
        </div>
      `;
      contInactivos.appendChild(cardInact);
    }
  });
}

function toggleUrgente(id) {
  reproducirSonidoClick('urgente');
  const item = inflables.find(i => i.id === id);
  if (item) {
    item.urgente = !item.urgente;
    if (item.urgente) item.estado = 'por_limpiar';
    guardar();
  }
}

function marcarUso(id) {
  reproducirSonidoClick('normal');
  const item = inflables.find(i => i.id === id);
  if (item) {
    if (item.estado === 'por_limpiar') {
      item.estado = 'limpio';
    } else {
      item.estado = 'por_limpiar';
      item.ultimoUso = new Date().toISOString().split('T')[0];
    }
    guardar();
  }
}

function marcarLimpio(id) {
  reproducirSonidoClick('normal');
  const item = inflables.find(i => i.id === id);
  if (item) {
    item.estado = 'limpio';
    item.urgente = false;
    item.ultimoUso = new Date().toISOString().split('T')[0];
    guardar();
  }
}

// --- TAREAS PENDIENTES ---
function renderTareas() {
  const contTareas = document.getElementById('lista_tareas');
  if (!contTareas) return;
  contTareas.innerHTML = '';

  if (tareas.length === 0) {
    contTareas.innerHTML = '<p style="color: #6b7280; font-size: 14px;">No hay tareas pendientes.</p>';
    return;
  }

  tareas.forEach(tarea => {
    const el = document.createElement('div');
    el.className = 'item-card';
    el.style = `
      display: flex; 
      align-items: center; 
      gap: 12px; 
      padding: 10px 14px;
      margin-bottom: 8px;
      background: white;
      border: 1px solid #d1d5db;
      border-radius: 8px;
    `;

    el.innerHTML = `
      <input 
        type="checkbox" 
        onchange="completarYEliminarTarea(${tarea.id})" 
        style="width: 20px; height: 20px; cursor: pointer; accent-color: #10b981;"
      >
      <span style="font-size: 15px; flex: 1; color: #1f2937; font-weight: 500;">
        ${tarea.texto}
      </span>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Borrar la tarea "${tarea.texto}"?`)) {
        completarYEliminarTarea(tarea.id);
      }
    });

    contTareas.appendChild(el);
  });
}

function completarYEliminarTarea(id) {
  reproducirSonidoClick('normal');
  tareas = tareas.filter(t => t.id !== id);
  guardarTareas();
}

// --- CAMIONETAS ---
function renderVehiculos() {
  const contVehiculos = document.getElementById('lista-vehiculos');
  if (!contVehiculos) return;
  contVehiculos.innerHTML = '';

  if (vehiculos.length === 0) {
    contVehiculos.innerHTML = '<p style="color: #6b7280;">No hay camionetas registradas.</p>';
    return;
  }

  vehiculos.forEach(v => {
    const diasAceite = calcularDiasDiferencia(v.fechaAceite);
    const diasVtv = calcularDiasDiferencia(v.fechaVtv);
    const diasGas = calcularDiasDiferencia(v.fechaGas);

    const alertaAceite = diasAceite !== null && diasAceite <= 15;
    const alertaVtv = diasVtv !== null && diasVtv <= 15;
    const alertaGas = diasGas !== null && diasGas <= 15;

    const el = document.createElement('div');
    el.className = 'vehiculo-card';
    el.innerHTML = `
      <div class="vehiculo-header">
        <h3>🚚 ${v.nombre}</h3>
      </div>
      <div class="mantenimiento-grid">
        <div class="mantenimiento-item ${alertaAceite ? 'alerta-roja' : ''}">
          <label>🛢️ Cambio de Aceite</label>
          <input type="date" value="${v.fechaAceite || ''}" onchange="actualizarMantenimiento(${v.id}, 'fechaAceite', this.value)">
          ${alertaAceite ? `<span style="font-size:11px; font-weight:bold;">⚠️ Quedan ${diasAceite < 0 ? '0 (Vencido)' : diasAceite + ' días'}</span>` : ''}
        </div>
        <div class="mantenimiento-item ${alertaVtv ? 'alerta-roja' : ''}">
          <label>📋 VTV</label>
          <input type="date" value="${v.fechaVtv || ''}" onchange="actualizarMantenimiento(${v.id}, 'fechaVtv', this.value)">
          ${alertaVtv ? `<span style="font-size:11px; font-weight:bold;">⚠️ Quedan ${diasVtv < 0 ? '0 (Vencido)' : diasVtv + ' días'}</span>` : ''}
        </div>
        <div class="mantenimiento-item ${alertaGas ? 'alerta-roja' : ''}">
          <label>🔥 Oblea de Gas</label>
          <input type="date" value="${v.fechaGas || ''}" onchange="actualizarMantenimiento(${v.id}, 'fechaGas', this.value)">
          ${alertaGas ? `<span style="font-size:11px; font-weight:bold;">⚠️ Quedan ${diasGas < 0 ? '0 (Vencido)' : diasGas + ' días'}</span>` : ''}
        </div>
      </div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Eliminar camioneta "${v.nombre}"?`)) {
        vehiculos = vehiculos.filter(veh => veh.id !== v.id);
        guardarVehiculos();
      }
    });

    contVehiculos.appendChild(el);
  });
}

function actualizarMantenimiento(idVehiculo, campo, nuevaFecha) {
  const vehiculo = vehiculos.find(v => v.id === idVehiculo);
  if (vehiculo) {
    vehiculo[campo] = nuevaFecha;
    guardarVehiculos();
  }
}

// --- PERSONAL ---
function renderPersonal() {
  const contPersonal = document.getElementById('lista-personal');
  if (!contPersonal) return;
  contPersonal.innerHTML = '';

  if (personal.length === 0) {
    contPersonal.innerHTML = '<p style="color: #6b7280;">No hay personal registrado.</p>';
    return;
  }

  personal.forEach(p => {
    let estadoTexto = p.estado === 'fuera' 
      ? '<span style="color:#6b7280;">Fuera de turno</span>' 
      : `<span style="color:#2563eb; font-weight:bold;">🟢 Trabajando</span>`;
    
    let btnAccion = p.estado === 'fuera'
      ? `<button style="background:#10b981; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer;" onclick="marcarIngreso(${p.id})">Ingreso</button>`
      : `<button style="background:#f59e0b; color:white; border:none; padding:6px 12px; border-radius:6px; cursor:pointer;" onclick="marcarEgreso(${p.id})">Egreso</button>`;

    const el = document.createElement('div');
    el.className = 'item-card';
    el.style = 'margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;';
    el.innerHTML = `
      <div>
        <strong>👷 ${p.nombre}</strong>
        <div style="font-size: 13px; margin-top: 4px;">${estadoTexto}</div>
        ${p.ultimoTiempo ? `<div style="font-size: 12px; color: #6b7280;">Último turno: ${p.ultimoTiempo}</div>` : ''}
      </div>
      <div>${btnAccion}</div>
    `;

    agregarEventoLongPress(el, () => {
      if (confirm(`¿Eliminar a "${p.nombre}"?`)) {
        personal = personal.filter(per => per.id !== p.id);
        guardarPersonal();
      }
    });

    contPersonal.appendChild(el);
  });
}

function marcarIngreso(id) {
  reproducirSonidoClick('normal');
  const p = personal.find(item => item.id === id);
  if (p) {
    p.estado = 'trabajando';
    p.horaIngreso = new Date().toISOString();
    guardarPersonal();
  }
}

function marcarEgreso(id) {
  reproducirSonidoClick('normal');
  const p = personal.find(item => item.id === id);
  if (p && p.horaIngreso) {
    const diffMs = new Date() - new Date(p.horaIngreso);
    const diffMins = Math.floor(diffMs / (1000 * 60));
    p.estado = 'fuera';
    p.ultimoTiempo = `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
    p.horaIngreso = null;
    guardarPersonal();
  }
}

// --- ESCUCHADORES DE FORMULARIOS ACTUALIZADOS CON CANTIDAD TOTAL ---
document.getElementById('form-puff-gazebo')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nom = document.getElementById('nombre-puff-gazebo');
  const cant = document.getElementById('cantidad-puff-gazebo');
  if (!nom.value.trim() || !cant.value) return;
  puffsGazebos.push({ id: Date.now(), nombre: nom.value.trim(), total: parseInt(cant.value), usados: 0 });
  nom.value = ''; cant.value = '';
  guardarPuffsGazebos();
});

document.getElementById('form-turbina')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nom = document.getElementById('nombre-turbina');
  const cant = document.getElementById('cantidad-turbina');
  if (!nom.value.trim() || !cant.value) return;
  turbinas.push({ id: Date.now(), nombre: nom.value.trim(), total: parseInt(cant.value), usados: 0 });
  nom.value = ''; cant.value = '';
  guardarTurbinas();
});

document.getElementById('form-cable')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nom = document.getElementById('nombre-cable');
  const cant = document.getElementById('cantidad-cable');
  if (!nom.value.trim() || !cant.value) return;
  cables.push({ id: Date.now(), nombre: nom.value.trim(), total: parseInt(cant.value), usados: 0 });
  nom.value = ''; cant.value = '';
  guardarCables();
});

document.getElementById('form-inflable')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('nombre');
  if (!input.value.trim()) return;
  inflables.push({ id: Date.now(), nombre: input.value.trim(), estado: 'limpio', urgente: false, ultimoUso: new Date().toISOString().split('T')[0] });
  input.value = '';
  guardar();
});

document.getElementById('form_tarea')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('input_tarea');
  if (!input.value.trim()) return;
  tareas.push({ id: Date.now(), texto: input.value.trim() });
  input.value = '';
  guardarTareas();
});

document.getElementById('form-vehiculo')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('nombre-vehiculo');
  if (!input.value.trim()) return;
  vehiculos.push({ id: Date.now(), nombre: input.value.trim(), fechaAceite: '', fechaVtv: '', fechaGas: '' });
  input.value = '';
  guardarVehiculos();
});

document.getElementById('form-personal')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('nombre-personal');
  if (!input.value.trim()) return;
  personal.push({ id: Date.now(), nombre: input.value.trim(), estado: 'fuera', horaIngreso: null, ultimoTiempo: null });
  input.value = '';
  guardarPersonal();
});

// --- INICIALIZACIÓN ---
render();
renderPuffsGazebos();
renderTurbinas();
renderCables();
renderResumenInicio();
renderTareas();
renderVehiculos();
renderPersonal();