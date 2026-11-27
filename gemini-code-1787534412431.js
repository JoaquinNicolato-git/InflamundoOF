// ==========================================
// 1. MODELO DE DATOS Y PERSISTENCIA (LOCALSTORAGE)
// ==========================================
let inflables = JSON.parse(localStorage.getItem('inflamundo_data')) || [];
let tareas = JSON.parse(localStorage.getItem('inflamundo_tareas')) || [];

function guardar() {
  localStorage.setItem('inflamundo_data', JSON.stringify(inflables));
  render();
}

function guardarTareas() {
  localStorage.setItem('inflamundo_tareas', JSON.stringify(tareas));
  renderTareas();
}

function calcularDias(fechaStr) {
  const diffMs = new Date() - new Date(fechaStr);
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

// ==========================================
// 2. RENDERIZADO Y ACCIONES DE INFLABLES
// ==========================================
function render() {
  const contLimpieza = document.getElementById('lista-limpieza');
  const contInactivos = document.getElementById('lista-inactivos');
  const contInventario = document.getElementById('lista-inventario');

  if (contLimpieza) contLimpieza.innerHTML = '';
  if (contInactivos) contInactivos.innerHTML = '';
  if (contInventario) contInventario.innerHTML = '';

  inflables.forEach(item => {
    const diasUso = calcularDias(item.ultimoUso);
    const esUrgente = item.estado === 'por_limpiar' && diasUso >= 3;
    const esInactivo = diasUso >= 15;

    const html = `
      <div class="item-card ${esUrgente ? 'urgente' : ''}">
        <div>
          <strong>${item.nombre}</strong>
          ${esUrgente ? '<span class="badge badge-urgente">⚠️ ¡Urgente!</span>' : ''}
          ${esInactivo ? '<span class="badge badge-inactivo">15+ días sin uso</span>' : ''}
          <div style="font-size: 12px; color: #4b5563;">Último uso: hace ${diasUso} días</div>
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          ${item.estado === 'por_limpiar' 
            ? `<button onclick="marcarLimpio(${item.id})">Marcar Limpio</button>`
            : `<button style="background:#4b5563" onclick="marcarUso(${item.id})">Usar</button>`
          }
          <button style="background:#ef4444" onclick="eliminarInflable(${item.id})">Eliminar</button>
        </div>
      </div>
    `;

    if (item.estado === 'por_limpiar' && contLimpieza) contLimpieza.innerHTML += html;
    if (esInactivo && contInactivos) contInactivos.innerHTML += html;
    if (contInventario) contInventario.innerHTML += html;
  });
}

function marcarLimpio(id) {
  const item = inflables.find(i => i.id === id);
  if (item) {
    item.estado = 'limpio';
    item.ultimoUso = new Date().toISOString().split('T')[0];
    guardar();
  }
}

function marcarUso(id) {
  const item = inflables.find(i => i.id === id);
  if (item) {
    item.estado = 'por_limpiar';
    item.ultimoUso = new Date().toISOString().split('T')[0];
    guardar();
  }
}

function eliminarInflable(id) {
  inflables = inflables.filter(item => item.id !== id);
  guardar();
}

// ==========================================
// 3. RENDERIZADO Y ACCIONES DE TAREAS
// ==========================================
function renderTareas() {
  const contTareas = document.getElementById('lista-tareas');
  if (!contTareas) return;

  contTareas.innerHTML = '';

  tareas.forEach(tarea => {
    const html = `
      <div class="item-card" style="display: flex; justify-content: space-between; align-items: center;">
        <span>${tarea.texto}</span>
        <button style="background:#ef4444" onclick="eliminarTarea(${tarea.id})">
          Eliminar
        </button>
      </div>
    `;
    contTareas.innerHTML += html;
  });
}

function eliminarTarea(id) {
  tareas = tareas.filter(t => t.id !== id);
  guardarTareas();
}

// ==========================================
// 4. LISTENERS DE FORMULARIOS
// ==========================================
const formInflable = document.getElementById('form-inflable');
if (formInflable) {
  formInflable.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('nombre');
    if (!input.value.trim()) return;

    inflables.push({
      id: Date.now(),
      nombre: input.value,
      estado: 'limpio',
      ultimoUso: new Date().toISOString().split('T')[0]
    });
    input.value = '';
    guardar();
  });
}

const formTarea = document.getElementById('form-tarea');
if (formTarea) {
  formTarea.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('texto-tarea');
    if (!input.value.trim()) return;

    tareas.push({
      id: Date.now(),
      texto: input.value
    });
    input.value = '';
    guardarTareas();
  });
}

// ==========================================
// 5. REGISTRO DE SERVICE WORKER PARA PWA
// ==========================================
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => console.log('PWA lista para instalar'))
    .catch(err => console.error('Error al registrar Service Worker:', err));
}

// Carga inicial
render();
renderTareas();