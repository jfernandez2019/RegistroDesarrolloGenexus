// ===================================================================
// VARIABLES GLOBALES Y CONFIGURACIÓN
// ===================================================================
let tasks = [];
let filteredTasks = [];
let editingIndex = -1;
let pendingAction = null;
let actionData = null;

const STORAGE_KEY = 'genexus_dev_tasks_v2';
const APP_CONFIG = {
    version: '2.1',
    autoSaveInterval: 30000,
    maxTasks: 1000
};

// ===================================================================
// INICIALIZACIÓN
// ===================================================================
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Inicializando Registro de Desarrollo GeneXus v' + APP_CONFIG.version);
    
    try {
        loadFromStorage();
        initializeForm();
        updateTasksTable();
        updateStatistics();
        setupEventListeners();
        
        console.log('✅ Sistema inicializado correctamente');
        showAlert('alertContainer', 'Sistema cargado correctamente con ' + tasks.length + ' tareas', 'success');
        
        // Auto-guardar cada 30 segundos
        setInterval(saveToStorage, APP_CONFIG.autoSaveInterval);
        
    } catch (error) {
        console.error('❌ Error inicializando:', error);
        showAlert('alertContainer', 'Error al inicializar el sistema', 'error');
    }
});

// ===================================================================
// EVENT LISTENERS Y CONFIGURACIÓN
// ===================================================================
function setupEventListeners() {
    // Event listener para carga de archivos
    const fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.addEventListener('change', loadJSON);
    }
    
    // Cerrar modal con Escape
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            closeModal();
        }
        
        // Ctrl+S para guardar
        if ((event.ctrlKey || event.metaKey) && event.key === 's') {
            event.preventDefault();
            downloadJSON();
        }
    });
    
    // Cerrar modal al hacer clic fuera
    window.addEventListener('click', function(event) {
        const modal = document.getElementById('confirmModal');
        if (event.target === modal) {
            closeModal();
        }
    });
    
    // Prevenir pérdida de datos
    window.addEventListener('beforeunload', function(event) {
        if (editingIndex >= 0) {
            event.preventDefault();
            event.returnValue = '¿Seguro que quieres salir? Los cambios sin guardar se perderán.';
        }
    });
}

// ===================================================================
// GESTIÓN DE PESTAÑAS - FUNCIONES BÁSICAS CORREGIDAS
// ===================================================================
function showTab(tabName) {
    try {
        console.log('Cambiando a pestaña:', tabName);
        
        // Remover clase active de todas las pestañas
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Activar pestaña seleccionada
        const targetTab = document.getElementById(tabName);
        const clickedTab = event ? event.target : document.querySelector(`[onclick="showTab('${tabName}')"]`);
        
        if (targetTab) {
            targetTab.classList.add('active');
            console.log('Pestaña activada:', tabName);
        } else {
            console.error('No se encontró la pestaña:', tabName);
        }
        
        if (clickedTab) {
            clickedTab.classList.add('active');
        }
        
        // Actualizar estadísticas si es necesario
        if (tabName === 'estadisticas') {
            updateStatistics();
        }
        
        // Limpiar alertas
        clearAlert('alertContainer');
        clearAlert('formAlertContainer');
        
    } catch (error) {
        console.error('Error al cambiar pestaña:', error);
    }
}

// ===================================================================
// INICIALIZACIÓN DEL FORMULARIO
// ===================================================================
function initializeForm() {
    const today = new Date().toISOString().split('T')[0];
    
    const fechaAsignacion = document.getElementById('fechaAsignacion');
    const estado = document.getElementById('estado');
    const horasReales = document.getElementById('horasReales');
    
    if (fechaAsignacion) fechaAsignacion.value = today;
    if (estado) estado.value = 'Pendiente';
    if (horasReales) horasReales.value = '0';
}

// ===================================================================
// GESTIÓN DE TAREAS (CRUD) - FUNCIONES CORREGIDAS
// ===================================================================
function saveTask() {
    try {
        console.log('Guardando tarea...');
        
        // Prevenir envío múltiple
        const submitBtn = document.getElementById('submitBtn');
        if (submitBtn && submitBtn.disabled) return;
        if (submitBtn) submitBtn.disabled = true;
        
        // Validar límite de tareas
        if (tasks.length >= APP_CONFIG.maxTasks && editingIndex < 0) {
            showAlert('formAlertContainer', `Límite máximo de ${APP_CONFIG.maxTasks} tareas alcanzado`, 'error');
            if (submitBtn) submitBtn.disabled = false;
            return;
        }
        
        // Recopilar datos del formulario
        const taskData = {
            id: editingIndex >= 0 ? tasks[editingIndex].id : generateTaskId(),
            jiraId: getValue('jiraId').trim(),
            fechaAsignacion: getValue('fechaAsignacion'),
            fechaInicio: getValue('fechaInicio'),
            fechaEntrega: getValue('fechaEntrega'),
            proyecto: getValue('proyecto'),
            tipoTarea: getValue('tipoTarea'),
            descripcion: getValue('descripcion').trim(),
            prioridad: getValue('prioridad'),
            estado: getValue('estado'),
            horasEstimadas: parseFloat(getValue('horasEstimadas')) || 0,
            horasReales: parseFloat(getValue('horasReales')) || 0,
            objetosGX: getValue('objetosGX').trim(),
            complejidad: getValue('complejidad'),
            tecnologia: getValue('tecnologia').trim(),
            observaciones: getValue('observaciones').trim(),
            fechaCreacion: editingIndex >= 0 ? tasks[editingIndex].fechaCreacion : new Date().toISOString(),
            fechaModificacion: new Date().toISOString()
        };
        
        console.log('Datos de tarea:', taskData);
        
        // Validar datos
        if (!validateTaskData(taskData)) {
            if (submitBtn) submitBtn.disabled = false;
            return;
        }
        
        // Guardar o actualizar
        if (editingIndex >= 0) {
            tasks[editingIndex] = taskData;
            showAlert('formAlertContainer', 'Tarea actualizada exitosamente', 'success');
            console.log('Tarea actualizada en índice:', editingIndex);
            cancelEdit();
        } else {
            tasks.push(taskData);
            showAlert('formAlertContainer', 'Tarea agregada exitosamente', 'success');
            console.log('Nueva tarea agregada. Total:', tasks.length);
            resetForm();
        }
        
        // Actualizar interfaz y guardar
        saveToStorage();
        updateTasksTable();
        updateStatistics();
        
        if (submitBtn) submitBtn.disabled = false;
        
    } catch (error) {
        console.error('Error al guardar tarea:', error);
        showAlert('formAlertContainer', 'Error al guardar la tarea: ' + error.message, 'error');
        const submitBtn = document.getElementById('submitBtn');
        if (submitBtn) submitBtn.disabled = false;
    }
}

function editTask(index) {
    try {
        console.log('Editando tarea en índice:', index);
        
        if (index < 0 || index >= tasks.length) {
            throw new Error('Índice de tarea inválido: ' + index);
        }
        
        const task = tasks[index];
        editingIndex = index;
        
        console.log('Datos de tarea a editar:', task);
        
        // Cambiar a pestaña de formulario
        showTab('agregar');
        
        // Esperar un poco para que la pestaña se active
        setTimeout(() => {
            // Llenar formulario
            setValue('jiraId', task.jiraId);
            setValue('fechaAsignacion', task.fechaAsignacion);
            setValue('fechaInicio', task.fechaInicio || '');
            setValue('fechaEntrega', task.fechaEntrega || '');
            setValue('proyecto', task.proyecto);
            setValue('tipoTarea', task.tipoTarea);
            setValue('descripcion', task.descripcion);
            setValue('prioridad', task.prioridad);
            setValue('estado', task.estado);
            setValue('horasEstimadas', task.horasEstimadas);
            setValue('horasReales', task.horasReales);
            setValue('objetosGX', task.objetosGX || '');
            setValue('complejidad', task.complejidad);
            setValue('tecnologia', task.tecnologia || '');
            setValue('observaciones', task.observaciones || '');
            
            // Cambiar UI para modo edición
            const formTitle = document.getElementById('formTitle');
            const submitBtn = document.getElementById('submitBtn');
            const cancelBtn = document.getElementById('cancelBtn');
            
            if (formTitle) formTitle.textContent = '✏️ Editar Tarea';
            if (submitBtn) submitBtn.textContent = 'Actualizar Tarea';
            if (cancelBtn) cancelBtn.style.display = 'inline-block';
            
            console.log('Formulario llenado para edición');
        }, 100);
        
    } catch (error) {
        console.error('Error al editar tarea:', error);
        showAlert('alertContainer', 'Error al cargar la tarea para edición: ' + error.message, 'error');
    }
}

function deleteTask(index) {
    try {
        console.log('Preparando eliminación de tarea en índice:', index);
        
        if (index < 0 || index >= tasks.length) {
            throw new Error('Índice de tarea inválido: ' + index);
        }
        
        const task = tasks[index];
        pendingAction = 'delete';
        actionData = index;
        
        const confirmMessage = document.getElementById('confirmMessage');
        const confirmDetails = document.getElementById('confirmDetails');
        const modal = document.getElementById('confirmModal');
        
        if (confirmMessage) confirmMessage.textContent = '¿Estás seguro de que deseas eliminar esta tarea?';
        if (confirmDetails) confirmDetails.textContent = `${task.jiraId} - ${task.descripcion}`;
        if (modal) modal.style.display = 'block';
        
        console.log('Modal de confirmación mostrado');
        
    } catch (error) {
        console.error('Error al preparar eliminación:', error);
        showAlert('alertContainer', 'Error al preparar eliminación de tarea: ' + error.message, 'error');
    }
}

function cancelEdit() {
    console.log('Cancelando edición');
    editingIndex = -1;
    
    const formTitle = document.getElementById('formTitle');
    const submitBtn = document.getElementById('submitBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    
    if (formTitle) formTitle.textContent = '➕ Agregar Nueva Tarea';
    if (submitBtn) submitBtn.textContent = 'Agregar Tarea';
    if (cancelBtn) cancelBtn.style.display = 'none';
    
    resetForm();
    clearAlert('formAlertContainer');
}

function resetForm() {
    const form = document.getElementById('taskForm');
    if (form) {
        form.reset();
        initializeForm();
    }
}

function clearAllData() {
    if (tasks.length === 0) {
        showAlert('alertContainer', 'No hay datos para limpiar', 'error');
        return;
    }
    
    pendingAction = 'clearAll';
    actionData = null;
    
    const confirmMessage = document.getElementById('confirmMessage');
    const confirmDetails = document.getElementById('confirmDetails');
    const modal = document.getElementById('confirmModal');
    
    if (confirmMessage) confirmMessage.textContent = '¿Estás seguro de que deseas eliminar TODAS las tareas?';
    if (confirmDetails) confirmDetails.textContent = `Se eliminarán ${tasks.length} tareas. Esta acción no se puede deshacer.`;
    if (modal) modal.style.display = 'block';
}

function executeAction() {
    try {
        console.log('Ejecutando acción:', pendingAction);
        
        if (pendingAction === 'delete' && actionData !== null) {
            tasks.splice(actionData, 1);
            showAlert('alertContainer', 'Tarea eliminada exitosamente', 'success');
            console.log('Tarea eliminada. Total restante:', tasks.length);
        } else if (pendingAction === 'clearAll') {
            tasks = [];
            showAlert('alertContainer', 'Todos los datos han sido eliminados', 'success');
            console.log('Todas las tareas eliminadas');
        }
        
        saveToStorage();
        updateTasksTable();
        updateStatistics();
        closeModal();
        
    } catch (error) {
        console.error('Error ejecutando acción:', error);
        showAlert('alertContainer', 'Error al ejecutar la acción: ' + error.message, 'error');
        closeModal();
    }
}

function closeModal() {
    const modal = document.getElementById('confirmModal');
    if (modal) {
        modal.style.display = 'none';
    }
    pendingAction = null;
    actionData = null;
}

// ===================================================================
// ACTUALIZACIÓN DE INTERFAZ - CORREGIDA
// ===================================================================
function updateTasksTable() {
    const tbody = document.querySelector('#tasksTable tbody');
    if (!tbody) {
        console.warn('No se encontró tbody de la tabla');
        return;
    }
    
    console.log('Actualizando tabla. Total tareas:', tasks.length);
    
    tbody.innerHTML = '';
    
    // Usar tareas filtradas si hay filtros activos, si no, usar todas
    const tasksToShow = filteredTasks.length > 0 || isFilterActive() ? filteredTasks : tasks;
    
    if (tasksToShow.length === 0 && tasks.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="15" class="empty-state">
                    <div>
                        <h3>📝 No hay tareas registradas</h3>
                        <p>¡Agrega tu primera tarea usando el formulario!</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    if (tasksToShow.length === 0 && tasks.length > 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="15" class="no-results">
                    <div>
                        <h3>🔍 No se encontraron resultados</h3>
                        <p>Intenta con otros términos de búsqueda o filtros</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    // Ordenar por fecha más reciente
    const sortedTasks = [...tasksToShow].sort((a, b) => 
        new Date(b.fechaAsignacion) - new Date(a.fechaAsignacion)
    );
    
    sortedTasks.forEach((task, sortedIndex) => {
        const originalIndex = tasks.findIndex(t => t.id === task.id);
        const row = document.createElement('tr');
        row.className = `priority-${task.prioridad.toLowerCase()}`;
        
        row.innerHTML = `
            <td>${highlightText(escapeHtml(task.jiraId))}</td>
            <td>${formatDate(task.fechaAsignacion)}</td>
            <td>${task.fechaInicio ? formatDate(task.fechaInicio) : '-'}</td>
            <td>${task.fechaEntrega ? formatDate(task.fechaEntrega) : '-'}</td>
            <td>${highlightText(escapeHtml(task.proyecto))}</td>
            <td>${highlightText(escapeHtml(task.tipoTarea))}</td>
            <td title="${escapeHtml(task.descripcion)}">${highlightText(truncateText(task.descripcion, 40))}</td>
            <td>${escapeHtml(task.prioridad)}</td>
            <td><span class="status-indicator status-${task.estado.toLowerCase().replace(/\s+/g, '')}">${escapeHtml(task.estado)}</span></td>
            <td>${task.horasEstimadas}</td>
            <td>${task.horasReales}</td>
            <td title="${escapeHtml(task.objetosGX || '')}">${highlightText(truncateText(task.objetosGX || '', 30))}</td>
            <td>${escapeHtml(task.complejidad)}</td>
            <td title="${escapeHtml(task.tecnologia || '')}">${highlightText(truncateText(task.tecnologia || '', 25))}</td>
            <td>
                <button class="action-btn edit-btn" onclick="editTask(${originalIndex})" title="Editar tarea">✏️</button>
                <button class="action-btn delete-btn" onclick="deleteTask(${originalIndex})" title="Eliminar tarea">🗑️</button>
            </td>
        `;
        
        tbody.appendChild(row);
    });
    
    updateSearchResults(tasksToShow.length);
    console.log('Tabla actualizada con', sortedTasks.length, 'tareas mostradas');
}

function updateStatistics() {
    try {
        // Siempre usar todas las tareas para estadísticas generales
        const completedTasks = tasks.filter(t => t.estado === 'Completado');
        const totalHorasEstimadas = tasks.reduce((sum, t) => sum + (t.horasEstimadas || 0), 0);
        const totalHorasReales = tasks.reduce((sum, t) => sum + (t.horasReales || 0), 0);
        const efficiency = totalHorasReales > 0 ? Math.round((totalHorasEstimadas / totalHorasReales) * 100) : 0;
        
        // Calcular días promedio
        let avgDays = 0;
        const validCompletedTasks = completedTasks.filter(task => 
            task.fechaInicio && task.fechaEntrega
        );
        
        if (validCompletedTasks.length > 0) {
            const totalDays = validCompletedTasks.reduce((sum, task) => {
                const inicio = new Date(task.fechaInicio);
                const fin = new Date(task.fechaEntrega);
                const dias = (fin - inicio) / (1000 * 60 * 60 * 24);
                return sum + Math.max(0, dias);
            }, 0);
            
            avgDays = Math.round((totalDays / validCompletedTasks.length) * 10) / 10;
        }
        
        // Actualizar elementos
        updateElement('totalTasks', tasks.length);
        updateElement('completedTasks', completedTasks.length);
        updateElement('efficiency', efficiency + '%');
        updateElement('totalEstimated', totalHorasEstimadas);
        updateElement('totalReal', totalHorasReales);
        updateElement('avgDays', avgDays);
        
        console.log('Estadísticas actualizadas');
        
    } catch (error) {
        console.error('Error actualizando estadísticas:', error);
    }
}

// ===================================================================
// SISTEMA DE BÚSQUEDA Y FILTROS
// ===================================================================
function filterTasks() {
    const searchTerm = getValue('searchInput').toLowerCase().trim();
    const filterEstado = getValue('filterEstado');
    const filterPrioridad = getValue('filterPrioridad');
    const filterProyecto = getValue('filterProyecto');
    
    console.log('Filtrando tareas con:', { searchTerm, filterEstado, filterPrioridad, filterProyecto });
    
    filteredTasks = tasks.filter(task => {
        // Filtro por texto de búsqueda
        const matchesSearch = !searchTerm || 
            task.jiraId.toLowerCase().includes(searchTerm) ||
            task.descripcion.toLowerCase().includes(searchTerm) ||
            task.proyecto.toLowerCase().includes(searchTerm) ||
            task.tipoTarea.toLowerCase().includes(searchTerm) ||
            (task.objetosGX && task.objetosGX.toLowerCase().includes(searchTerm)) ||
            (task.tecnologia && task.tecnologia.toLowerCase().includes(searchTerm)) ||
            (task.observaciones && task.observaciones.toLowerCase().includes(searchTerm));
        
        // Filtros por dropdowns
        const matchesEstado = !filterEstado || task.estado === filterEstado;
        const matchesPrioridad = !filterPrioridad || task.prioridad === filterPrioridad;
        const matchesProyecto = !filterProyecto || task.proyecto === filterProyecto;
        
        return matchesSearch && matchesEstado && matchesPrioridad && matchesProyecto;
    });
    
    console.log('Tareas filtradas:', filteredTasks.length);
    
    // Actualizar tabla
    updateTasksTable();
    
    // Marcar como búsqueda activa
    const container = document.querySelector('.search-container');
    if (container) {
        const parent = container.parentElement;
        if (isFilterActive()) {
            parent.classList.add('search-active');
        } else {
            parent.classList.remove('search-active');
            filteredTasks = [];
        }
    }
}

function clearSearch() {
    console.log('Limpiando búsqueda');
    
    // Limpiar todos los campos de búsqueda y filtros
    setValue('searchInput', '');
    setValue('filterEstado', '');
    setValue('filterPrioridad', '');
    setValue('filterProyecto', '');
    
    // Resetear filtros
    filteredTasks = [];
    
    // Actualizar tabla y remover clase de búsqueda activa
    updateTasksTable();
    const container = document.querySelector('.search-container');
    if (container) {
        container.parentElement.classList.remove('search-active');
    }
}

function isFilterActive() {
    return getValue('searchInput').trim() !== '' ||
           getValue('filterEstado') !== '' ||
           getValue('filterPrioridad') !== '' ||
           getValue('filterProyecto') !== '';
}

function highlightText(text) {
    const searchTerm = getValue('searchInput').toLowerCase().trim();
    if (!searchTerm || !text) return text;
    
    const regex = new RegExp(`(${escapeRegExp(searchTerm)})`, 'gi');
    return text.replace(regex, '<span class="highlight">$1</span>');
}

function updateSearchResults(count) {
    const resultsElement = document.getElementById('searchResults');
    if (!resultsElement) return;
    
    if (isFilterActive()) {
        const totalTasks = tasks.length;
        resultsElement.textContent = `Mostrando ${count} de ${totalTasks} tareas`;
        resultsElement.style.fontWeight = 'bold';
        resultsElement.style.color = '#3498db';
    } else {
        resultsElement.textContent = `Mostrando todas las tareas (${tasks.length})`;
        resultsElement.style.fontWeight = 'normal';
        resultsElement.style.color = '#6c757d';
    }
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ===================================================================
// ALMACENAMIENTO LOCAL
// ===================================================================
function saveToStorage() {
    try {
        const dataToSave = {
            version: APP_CONFIG.version,
            lastSave: new Date().toISOString(),
            totalTasks: tasks.length,
            tasks: tasks
        };
        
        localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
        console.log('💾 Datos guardados automáticamente. Total tareas:', tasks.length);
        
    } catch (error) {
        console.error('Error guardando datos:', error);
        showAlert('alertContainer', 'Error al guardar datos localmente', 'error');
    }
}

function loadFromStorage() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            const data = JSON.parse(stored);
            
            if (data.tasks && Array.isArray(data.tasks)) {
                tasks = data.tasks.map(task => ({
                    id: task.id || generateTaskId(),
                    fechaCreacion: task.fechaCreacion || new Date().toISOString(),
                    fechaModificacion: task.fechaModificacion || new Date().toISOString(),
                    ...task
                }));
                
                console.log(`📂 ${tasks.length} tareas cargadas desde almacenamiento local`);
            }
        }
    } catch (error) {
        console.error('Error cargando datos:', error);
        tasks = [];
        showAlert('alertContainer', 'Error al cargar datos guardados', 'error');
    }
}

// ===================================================================
// GESTIÓN DE ARCHIVOS
// ===================================================================
function downloadJSON() {
    try {
        if (tasks.length === 0) {
            showAlert('alertContainer', 'No hay datos para descargar', 'error');
            return;
        }
        
        const dataStr = JSON.stringify({
            version: APP_CONFIG.version,
            exportDate: new Date().toISOString(),
            totalTasks: tasks.length,
            metadata: {
                completedTasks: tasks.filter(t => t.estado === 'Completado').length,
                totalHours: tasks.reduce((sum, t) => sum + (t.horasReales || 0), 0)
            },
            tasks: tasks
        }, null, 2);
        
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        const today = new Date().toISOString().split('T')[0];
        link.href = url;
        link.download = `genexus_tasks_${today}.json`;
        link.style.display = 'none';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showAlert('alertContainer', 'Datos JSON descargados exitosamente', 'success');
        
    } catch (error) {
        console.error('Error descargando JSON:', error);
        showAlert('alertContainer', 'Error al descargar datos JSON', 'error');
    }
}

function downloadCSV() {
    try {
        if (tasks.length === 0) {
            showAlert('alertContainer', 'No hay datos para descargar', 'error');
            return;
        }
        
        const headers = [
            'ID Jira', 'Fecha Asignacion', 'Fecha Inicio', 'Fecha Entrega', 'Proyecto',
            'Tipo de Tarea', 'Descripcion', 'Prioridad', 'Estado', 'Horas Estimadas',
            'Horas Reales', 'Objetos GX', 'Complejidad', 'Tecnologia', 'Observaciones'
        ];
        
        let csv = headers.join(',') + '\n';
        
        tasks.forEach(task => {
            const row = [
                `"${escapeCSV(task.jiraId)}"`,
                task.fechaAsignacion,
                task.fechaInicio || '',
                task.fechaEntrega || '',
                `"${escapeCSV(task.proyecto)}"`,
                `"${escapeCSV(task.tipoTarea)}"`,
                `"${escapeCSV(task.descripcion)}"`,
                task.prioridad,
                `"${escapeCSV(task.estado)}"`,
                task.horasEstimadas,
                task.horasReales,
                `"${escapeCSV(task.objetosGX || '')}"`,
                task.complejidad,
                `"${escapeCSV(task.tecnologia || '')}"`,
                `"${escapeCSV(task.observaciones || '')}"`
            ];
            csv += row.join(',') + '\n';
        });
        
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        const today = new Date().toISOString().split('T')[0];
        link.href = url;
        link.download = `genexus_tasks_${today}.csv`;
        link.style.display = 'none';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showAlert('alertContainer', 'CSV descargado exitosamente', 'success');
        
    } catch (error) {
        console.error('Error descargando CSV:', error);
        showAlert('alertContainer', 'Error al descargar datos CSV', 'error');
    }
}

function loadJSON(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            
            let tasksToLoad = [];
            
            if (data.tasks && Array.isArray(data.tasks)) {
                tasksToLoad = data.tasks;
            } else if (Array.isArray(data)) {
                tasksToLoad = data;
            } else {
                throw new Error('Formato de archivo inválido');
            }
            
            const validTasks = tasksToLoad.filter(task => 
                task.jiraId && task.descripcion && task.proyecto
            );
            
            if (validTasks.length > 0) {
                tasks = validTasks.map(task => ({
                    id: task.id || generateTaskId(),
                    fechaCreacion: task.fechaCreacion || new Date().toISOString(),
                    fechaModificacion: new Date().toISOString(),
                    ...task
                }));
                
                saveToStorage();
                updateTasksTable();
                updateStatistics();
                showAlert('alertContainer', `${validTasks.length} tareas cargadas exitosamente`, 'success');
            } else {
                showAlert('alertContainer', 'No se encontraron tareas válidas en el archivo', 'error');
            }
            
        } catch (error) {
            console.error('Error parsing JSON:', error);
            showAlert('alertContainer', 'Error al leer el archivo JSON', 'error');
        }
    };
    
    reader.readAsText(file);
    event.target.value = '';
}

// ===================================================================
// SISTEMA DE ALERTAS
// ===================================================================
function showAlert(containerId, message, type) {
    try {
        const container = document.getElementById(containerId);
        if (!container) {
            console.warn('Contenedor de alerta no encontrado:', containerId);
            return;
        }
        
        const alertClass = type === 'success' ? 'alert-success' : 'alert-error';
        const icon = type === 'success' ? '✅' : '⚠️';
        
        container.innerHTML = `
            <div class="alert ${alertClass}">
                ${icon} ${message}
            </div>
        `;
        
        setTimeout(() => {
            clearAlert(containerId);
        }, 5000);
        
    } catch (error) {
        console.error('Error mostrando alerta:', error);
    }
}

function clearAlert(containerId) {
    try {
        const container = document.getElementById(containerId);
        if (container) {
            container.innerHTML = '';
        }
    } catch (error) {
        console.error('Error limpiando alerta:', error);
    }
}

// ===================================================================
// FUNCIONES DE UTILIDAD
// ===================================================================
function generateTaskId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function getValue(elementId) {
    const element = document.getElementById(elementId);
    return element ? element.value : '';
}

function setValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.value = value || '';
    }
}

function updateElement(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = value;
    }
}

function truncateText(text, maxLength) {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeCSV(text) {
    if (!text) return '';
    return text.toString().replace(/"/g, '""');
}

function formatDate(dateString) {
    if (!dateString) return '-';
    try {
        const date = new Date(dateString);
        return date.toLocaleDateString('es-ES', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
    } catch (error) {
        return dateString;
    }
}

function validateTaskData(taskData) {
    const errors = [];
    
    if (!taskData.jiraId || taskData.jiraId.trim() === '') {
        errors.push('ID de Jira es obligatorio');
    }
    
    if (!taskData.descripcion || taskData.descripcion.trim() === '') {
        errors.push('Descripción es obligatoria');
    }
    
    if (!taskData.proyecto) {
        errors.push('Proyecto es obligatorio');
    }
    
    if (!taskData.tipoTarea) {
        errors.push('Tipo de tarea es obligatorio');
    }
    
    if (!taskData.prioridad) {
        errors.push('Prioridad es obligatoria');
    }
    
    if (!taskData.complejidad) {
        errors.push('Complejidad es obligatoria');
    }
    
    if (!taskData.horasEstimadas || taskData.horasEstimadas <= 0) {
        errors.push('Horas estimadas debe ser mayor a 0');
    }
    
    if (taskData.horasReales < 0) {
        errors.push('Horas reales no puede ser negativo');
    }
    
    // Validar fechas
    if (taskData.fechaInicio && taskData.fechaEntrega) {
        const inicio = new Date(taskData.fechaInicio);
        const entrega = new Date(taskData.fechaEntrega);
        if (entrega < inicio) {
            errors.push('Fecha de entrega no puede ser anterior a fecha de inicio');
        }
    }
    
    // Validar duplicados
    const existingTask = tasks.find((task, index) => 
        task.jiraId === taskData.jiraId && index !== editingIndex
    );
    
    if (existingTask) {
        errors.push(`Ya existe una tarea con el ID de Jira: ${taskData.jiraId}`);
    }
    
    if (errors.length > 0) {
        const errorMessage = 'Errores de validación:\n• ' + errors.join('\n• ');
        showAlert('formAlertContainer', errorMessage, 'error');
        return false;
    }
    
    return true;
}

// ===================================================================
// FUNCIONES ADICIONALES Y UTILIDADES
// ===================================================================
function getDetailedStats() {
    const stats = {
        total: tasks.length,
        byStatus: {},
        byPriority: {},
        byComplexity: {},
        byProject: {},
        byType: {},
        efficiency: {
            total: 0
        },
        timeStats: {
            avgCompletionDays: 0,
            totalHoursEstimated: 0,
            totalHoursReal: 0
        }
    };
    
    tasks.forEach(task => {
        stats.byStatus[task.estado] = (stats.byStatus[task.estado] || 0) + 1;
        stats.byPriority[task.prioridad] = (stats.byPriority[task.prioridad] || 0) + 1;
        stats.byComplexity[task.complejidad] = (stats.byComplexity[task.complejidad] || 0) + 1;
        stats.byProject[task.proyecto] = (stats.byProject[task.proyecto] || 0) + 1;
        stats.byType[task.tipoTarea] = (stats.byType[task.tipoTarea] || 0) + 1;
        
        stats.timeStats.totalHoursEstimated += task.horasEstimadas || 0;
        stats.timeStats.totalHoursReal += task.horasReales || 0;
    });
    
    if (stats.timeStats.totalHoursReal > 0) {
        stats.efficiency.total = Math.round(
            (stats.timeStats.totalHoursEstimated / stats.timeStats.totalHoursReal) * 100
        );
    }
    
    return stats;
}

function logStats() {
    const stats = getDetailedStats();
    console.group('📊 Estadísticas Detalladas');
    console.log('Total de tareas:', stats.total);
    console.log('Por estado:', stats.byStatus);
    console.log('Por prioridad:', stats.byPriority);
    console.log('Por complejidad:', stats.byComplexity);
    console.log('Por proyecto:', stats.byProject);
    console.log('Eficiencia total:', stats.efficiency.total + '%');
    console.groupEnd();
}

function exportData() {
    console.log('📋 Datos de tareas:', JSON.stringify(tasks, null, 2));
}

// ===================================================================
// MANEJO DE ERRORES GLOBALES
// ===================================================================
window.addEventListener('error', function(event) {
    console.error('❌ Error global:', event.error);
    showAlert('alertContainer', 'Se produjo un error inesperado', 'error');
});

window.addEventListener('unhandledrejection', function(event) {
    console.error('❌ Promise rechazada:', event.reason);
    showAlert('alertContainer', 'Error en operación asíncrona', 'error');
});

// ===================================================================
// EASTER EGG Y INFORMACIÓN DE DESARROLLO
// ===================================================================
let konamiCode = [];
const konamiSequence = [
    'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
    'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
    'KeyB', 'KeyA'
];

document.addEventListener('keydown', function(event) {
    konamiCode.push(event.code);
    konamiCode = konamiCode.slice(-konamiSequence.length);
    
    if (JSON.stringify(konamiCode) === JSON.stringify(konamiSequence)) {
        showAlert('alertContainer', '🎉 ¡Konami Code activado! Eres un verdadero desarrollador GeneXus 🚀', 'success');
        document.body.style.animation = 'rainbow 3s infinite';
        setTimeout(() => {
            document.body.style.animation = '';
        }, 6000);
    }
});

// CSS para easter egg
const style = document.createElement('style');
style.textContent = `
    @keyframes rainbow {
        0% { filter: hue-rotate(0deg); }
        100% { filter: hue-rotate(360deg); }
    }
`;
document.head.appendChild(style);

// ===================================================================
// INFORMACIÓN DE CONSOLA
// ===================================================================
console.log('%c🚀 Registro de Desarrollo GeneXus v' + APP_CONFIG.version, 'color: #3498db; font-size: 20px; font-weight: bold;');
console.log('%c📊 Sistema cargado correctamente', 'color: #27ae60; font-size: 14px;');
console.log('%c💡 Comandos disponibles:', 'color: #f39c12; font-weight: bold;');
console.log('  - tasks: Ver array de tareas');
console.log('  - logStats(): Mostrar estadísticas detalladas');
console.log('  - exportData(): Exportar datos a consola');
console.log('  - getDetailedStats(): Obtener estadísticas completas');
console.log('  - filterTasks(): Aplicar filtros manualmente');
console.log('  - clearSearch(): Limpiar búsqueda y filtros');

console.log('✅ Sistema Registro GeneXus completamente funcional con buscador!');