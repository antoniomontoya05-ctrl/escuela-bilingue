const token = localStorage.getItem('token');
const usuario = JSON.parse(localStorage.getItem('usuario'));

if (!token || !usuario) window.location.href = 'index.html';

document.getElementById('infoUsuario').textContent = `${usuario.nombre} (${usuario.rol})`;

const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
};

let cacheEstudiantes = [];
let cacheMatriculas = [];
let cachePagos = [];
let cacheUsuarios = [];
let cacheGrados = [];
let cacheMaterias = [];
let chartMetodosInst = null;
let chartOcupacionInst = null;

function cerrarSesion() {
    localStorage.clear();
    window.location.href = 'index.html';
}

function exportarExcel(tableId, nombreArchivo) {
    const tabla = document.getElementById(tableId);
    const wb = XLSX.utils.table_to_book(tabla, { sheet: "Reporte" });
    XLSX.writeFile(wb, `${nombreArchivo}_2026.xlsx`);
}

function exportarPDF(tableId, titulo, resumenId = null) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14);
    doc.text(`Sistema Escolar 2026 - ${titulo}`, 14, 15);
    doc.setFontSize(9);
    doc.text(`Generado: ${new Date().toLocaleString('es-HN')}`, 14, 21);

    let startY = 26;
    if (resumenId) {
        const textoResumen = document.getElementById(resumenId)?.textContent?.trim();
        if (textoResumen) {
            doc.text(textoResumen, 14, 27);
            startY = 32;
        }
    }

    doc.autoTable({ html: `#${tableId}`, startY, styles: { fontSize: 8 } });
    doc.save(`${titulo.replace(/\s+/g, '_')}_2026.pdf`);
}

async function enviarPeticion(url, method = 'GET', body = null) {
    const opts = { method, headers };
    if (body !== null) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    if (res.status === 401) {
        cerrarSesion();
        return { ok: false, data: { error: 'Sesión expirada.' } };
    }
    const data = await res.json();
    return { ok: res.ok, data };
}

async function inicializar() {
    const { ok, data: kpi } = await enviarPeticion('/api/dashboard');
    if (!ok) return;

    document.getElementById('kpiEstudiantes').textContent = kpi.total_estudiantes;
    document.getElementById('kpiMatriculas').textContent = kpi.matriculas_activas;
    document.getElementById('kpiIngresos').textContent = `L ${parseFloat(kpi.ingresos_totales).toFixed(2)}`;
    document.getElementById('kpiPromedio').textContent = `${kpi.promedio_academico}%`;

    if (usuario.rol === 'Secretaria') {
        document.getElementById('panelSecretaria').classList.remove('d-none');
        cargarDatosSecretaria();
    } else if (usuario.rol === 'Docente') {
        document.getElementById('panelDocente').classList.remove('d-none');
        const { data: grados } = await enviarPeticion('/api/grados');
        const select = document.getElementById('docenteGrado');
        select.innerHTML = grados.map(g => `<option value="${g.id_grado}">${g.nombre_grado} - Sección ${g.seccion}</option>`).join('');
        if (grados.length > 0) cargarDatosDocente();
    } else if (usuario.rol === 'Director') {
        document.getElementById('panelDirector').classList.remove('d-none');
        const selMes = document.getElementById('dirMesMorosidad');
        if (selMes && !selMes.dataset.init) {
            const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
            selMes.value = meses[new Date().getMonth()];
            selMes.dataset.init = '1';
        }
        cargarResumenDirector();
    }
}

async function cargarDatosSecretaria() {
    const [estRes, gradRes, matRes, pagRes, usuRes, docRes, asigRes] = await Promise.all([
        enviarPeticion('/api/estudiantes'),
        enviarPeticion('/api/grados'),
        enviarPeticion('/api/matriculas'),
        enviarPeticion('/api/pagos'),
        enviarPeticion('/api/usuarios'),
        enviarPeticion('/api/docentes'),
        enviarPeticion('/api/materias')
    ]);

    cacheEstudiantes = estRes.data || [];
    cacheGrados = gradRes.data || [];
    cacheMatriculas = matRes.data || [];
    cachePagos = pagRes.data || [];
    cacheUsuarios = usuRes.data || [];
    cacheMaterias = asigRes.data || [];
    const docentes = docRes.data || [];

    document.querySelector('#tablaEstudiantes tbody').innerHTML = cacheEstudiantes.map(e => `
        <tr>
            <td>${e.identidad}</td>
            <td>${e.nombres} ${e.apellidos}</td>
            <td>${e.encargado_nombre}</td>
            <td>${e.encargado_telefono}</td>
            <td class="text-nowrap">
                <button onclick="editarEst(${e.id_estudiante})" class="btn btn-sm btn-warning py-0">Editar</button>
                <button onclick="eliminarEst(${e.id_estudiante})" class="btn btn-sm btn-danger py-0">Baja</button>
            </td>
        </tr>`).join('');
    document.getElementById('matEstudiante').innerHTML = cacheEstudiantes.map(e => `<option value="${e.id_estudiante}">${e.identidad} - ${e.nombres} ${e.apellidos}</option>`).join('');

    const opcionesGrados = cacheGrados.map(g => `<option value="${g.id_grado}">${g.nombre_grado} "${g.seccion}"</option>`).join('');
    document.getElementById('matGrado').innerHTML = opcionesGrados;
    document.getElementById('asigGrado').innerHTML = opcionesGrados;
    if (document.getElementById('promOrigen')) document.getElementById('promOrigen').innerHTML = opcionesGrados;
    if (document.getElementById('promDestino')) document.getElementById('promDestino').innerHTML = opcionesGrados;
    const opcionesFiltroGrado = `<option value="">Todos los grados</option>${opcionesGrados}`;
    document.getElementById('repMatGrado').innerHTML = opcionesFiltroGrado;
    document.getElementById('repPagGrado').innerHTML = opcionesFiltroGrado;
    document.getElementById('repNotGrado').innerHTML = opcionesFiltroGrado;
    if (document.getElementById('repAsistGrado')) document.getElementById('repAsistGrado').innerHTML = opcionesFiltroGrado;

    document.querySelector('#tablaGrados tbody').innerHTML = cacheGrados.map(g => `
        <tr>
            <td>${g.nombre_grado}</td>
            <td>${g.seccion}</td>
            <td>${g.anio_lectivo}</td>
            <td>${g.cupo_maximo}</td>
            <td class="text-nowrap">
                <button onclick="editarGrad(${g.id_grado})" class="btn btn-sm btn-warning py-0">Editar</button>
                <button onclick="eliminarGrad(${g.id_grado})" class="btn btn-sm btn-danger py-0">Eliminar</button>
            </td>
        </tr>`).join('');

    document.querySelector('#tablaMatriculas tbody').innerHTML = cacheMatriculas.map(m => `
        <tr>
            <td>${m.id_matricula}</td>
            <td>${m.identidad}</td>
            <td>${m.estudiante}</td>
            <td>${m.nombre_grado} "${m.seccion}"</td>
            <td>L ${parseFloat(m.monto_matricula).toFixed(2)}</td>
            <td>${m.fecha_matricula.split('T')[0]}</td>
            <td><span class="badge ${m.estado_matricula === 'Activa' ? 'bg-success' : 'bg-secondary'}">${m.estado_matricula}</span></td>
            <td class="text-nowrap">
                <button onclick="editarMat(${m.id_matricula})" class="btn btn-sm btn-warning py-0">Editar</button>
                <button onclick="eliminarMat(${m.id_matricula})" class="btn btn-sm btn-danger py-0">Eliminar</button>
            </td>
        </tr>`).join('');
    const opcionesMatActivas = cacheMatriculas
        .filter(m => m.estado_matricula === 'Activa')
        .map(m => `<option value="${m.id_matricula}">Mat #${m.id_matricula} - ${m.estudiante} (${m.nombre_grado} "${m.seccion}")</option>`).join('');
    document.getElementById('pagoMatricula').innerHTML = opcionesMatActivas;
    if (document.getElementById('estCuentaMatricula')) document.getElementById('estCuentaMatricula').innerHTML = opcionesMatActivas;
    if (document.getElementById('boletaMatricula')) document.getElementById('boletaMatricula').innerHTML = opcionesMatActivas;

    document.querySelector('#tablaPagos tbody').innerHTML = cachePagos.map(p => `
        <tr>
            <td>${p.recibo_numero}</td>
            <td>${p.estudiante}</td>
            <td>${p.nombre_grado}</td>
            <td>${p.concepto}</td>
            <td>L ${parseFloat(p.monto).toFixed(2)}</td>
            <td>${p.metodo_pago}</td>
            <td class="text-nowrap">
                <button onclick="generarReciboPDF(${p.id_pago})" class="btn btn-sm btn-outline-danger py-0" title="Descargar Recibo PDF">Recibo PDF</button>
                <button onclick="editarPago(${p.id_pago})" class="btn btn-sm btn-warning py-0">Editar</button>
                <button onclick="eliminarPago(${p.id_pago})" class="btn btn-sm btn-danger py-0">Anular</button>
            </td>
        </tr>`).join('');

    document.querySelector('#tablaUsuarios tbody').innerHTML = cacheUsuarios.map(u => `
        <tr>
            <td>${u.nombre_completo}</td>
            <td>${u.email}</td>
            <td>${u.nombre_rol}</td>
            <td><span class="badge ${u.estado ? 'bg-success' : 'bg-secondary'}">${u.estado ? 'Activo' : 'Inactivo'}</span></td>
            <td class="text-nowrap">
                <button onclick="editarUsu(${u.id_usuario})" class="btn btn-sm btn-warning py-0">Editar</button>
                <button onclick="eliminarUsu(${u.id_usuario})" class="btn btn-sm btn-danger py-0">Desactivar</button>
            </td>
        </tr>`).join('');

    document.getElementById('asigDocente').innerHTML = docentes.map(d => `<option value="${d.id_usuario}">${d.nombre_completo}</option>`).join('');
    document.querySelector('#tablaMaterias tbody').innerHTML = cacheMaterias.map(a => `
        <tr>
            <td>${a.nombre_materia}</td>
            <td>${a.nombre_grado} "${a.seccion}"</td>
            <td>${a.docente}</td>
            <td class="text-nowrap">
                <button onclick="editarAsig(${a.id_materia})" class="btn btn-sm btn-warning py-0">Editar</button>
                <button onclick="eliminarAsig(${a.id_materia})" class="btn btn-sm btn-danger py-0">Eliminar</button>
            </td>
        </tr>`).join('');
}

// --- VALIDACIONES EN TIEMPO REAL ---
const REGEX_SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]{2,60}$/;
const REGEX_IDENTIDAD = /^\d{13}$/;
const REGEX_TELEFONO = /^\d{8}$/;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_SECCION = /^[A-Za-z]{1,5}$/;

document.getElementById('estFecha')?.setAttribute('max', new Date().toISOString().split('T')[0]);
document.getElementById('estIdentidad')?.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 13);
});
document.getElementById('estTelefono')?.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8);
});
['estNombres', 'estApellidos', 'estEncargado', 'usuNombre'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', (e) => {
        e.target.value = e.target.value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, '');
    });
});
document.getElementById('gradSeccion')?.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 5);
});

// --- ESTUDIANTES ---
document.getElementById('formEstudiante')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('estId').value;
    const payload = {
        identidad: document.getElementById('estIdentidad').value.trim(),
        nombres: document.getElementById('estNombres').value.trim(),
        apellidos: document.getElementById('estApellidos').value.trim(),
        fecha_nacimiento: document.getElementById('estFecha').value,
        encargado_nombre: document.getElementById('estEncargado').value.trim(),
        encargado_telefono: document.getElementById('estTelefono').value.trim()
    };
    if (!REGEX_IDENTIDAD.test(payload.identidad)) return alert('La identidad debe tener exactamente 13 dígitos numéricos.');
    if (!REGEX_SOLO_LETRAS.test(payload.nombres) || !REGEX_SOLO_LETRAS.test(payload.apellidos)) return alert('Nombres y apellidos solo deben contener letras y espacios.');
    if (!REGEX_SOLO_LETRAS.test(payload.encargado_nombre)) return alert('El nombre del encargado solo debe contener letras y espacios.');
    if (!REGEX_TELEFONO.test(payload.encargado_telefono)) return alert('El teléfono debe tener exactamente 8 dígitos numéricos.');
    const { ok, data } = await enviarPeticion(id ? `/api/estudiantes/${id}` : '/api/estudiantes', id ? 'PUT' : 'POST', payload);
    alert(data.mensaje || data.error);
    if (ok) { cancelarEdicionEst(); inicializar(); }
});

function editarEst(id) {
    const est = cacheEstudiantes.find(e => e.id_estudiante === id);
    if (!est) return;
    document.getElementById('estId').value = est.id_estudiante;
    document.getElementById('estIdentidad').value = est.identidad;
    document.getElementById('estNombres').value = est.nombres;
    document.getElementById('estApellidos').value = est.apellidos;
    document.getElementById('estFecha').value = est.fecha_nacimiento.split('T')[0];
    document.getElementById('estEncargado').value = est.encargado_nombre;
    document.getElementById('estTelefono').value = est.encargado_telefono;
    document.getElementById('btnGuardarEst').textContent = 'Actualizar';
    document.getElementById('btnCancelarEst').classList.remove('d-none');
}

function cancelarEdicionEst() {
    document.getElementById('formEstudiante').reset();
    document.getElementById('estId').value = '';
    document.getElementById('btnGuardarEst').textContent = 'Guardar Estudiante';
    document.getElementById('btnCancelarEst').classList.add('d-none');
}

async function eliminarEst(id) {
    if (!confirm('¿Dar de baja al estudiante?')) return;
    const { ok, data } = await enviarPeticion(`/api/estudiantes/${id}`, 'DELETE');
    if (!ok) alert(data.error);
    inicializar();
}

// --- MATRICULAS ---
document.getElementById('formMatricula')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('matId').value;
    const monto = Number(document.getElementById('matMonto').value);
    if (!Number.isFinite(monto) || monto <= 0) return alert('El monto de matrícula debe ser mayor a 0.');
    const payload = id
        ? {
            monto_matricula: document.getElementById('matMonto').value,
            estado_matricula: document.getElementById('matEstado').value
        }
        : {
            id_estudiante: document.getElementById('matEstudiante').value,
            id_grado: document.getElementById('matGrado').value,
            monto_matricula: document.getElementById('matMonto').value
        };
    const { ok, data } = await enviarPeticion(id ? `/api/matriculas/${id}` : '/api/matriculas', id ? 'PUT' : 'POST', payload);
    alert(data.mensaje || data.error);
    if (ok) { cancelarEdicionMat(); inicializar(); }
});

function editarMat(id) {
    const mat = cacheMatriculas.find(m => m.id_matricula === id);
    if (!mat) return;
    document.getElementById('matId').value = mat.id_matricula;
    document.getElementById('matEstudiante').value = mat.id_estudiante;
    document.getElementById('matGrado').value = mat.id_grado;
    document.getElementById('matEstudiante').disabled = true;
    document.getElementById('matGrado').disabled = true;
    document.getElementById('matMonto').value = mat.monto_matricula;
    document.getElementById('matEstado').value = mat.estado_matricula;
    document.getElementById('wrapMatEstado').classList.remove('d-none');
    document.getElementById('btnGuardarMat').textContent = 'Actualizar';
    document.getElementById('btnCancelarMat').classList.remove('d-none');
}

function cancelarEdicionMat() {
    document.getElementById('formMatricula').reset();
    document.getElementById('matId').value = '';
    document.getElementById('matEstudiante').disabled = false;
    document.getElementById('matGrado').disabled = false;
    document.getElementById('wrapMatEstado').classList.add('d-none');
    document.getElementById('btnGuardarMat').textContent = 'Matricular';
    document.getElementById('btnCancelarMat').classList.add('d-none');
}

async function eliminarMat(id) {
    if (!confirm('¿Eliminar esta matrícula?')) return;
    const { ok, data } = await enviarPeticion(`/api/matriculas/${id}`, 'DELETE');
    alert(data.mensaje || data.error);
    if (ok) inicializar();
}

// --- PAGOS ---
document.getElementById('formPago')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('pagoId').value;
    const concepto = document.getElementById('pagoConcepto').value.trim();
    const monto = Number(document.getElementById('pagoMonto').value);
    if (concepto.length < 3) return alert('El concepto debe tener al menos 3 caracteres.');
    if (!Number.isFinite(monto) || monto <= 0) return alert('El monto del pago debe ser mayor a 0.');
    const payload = id
        ? {
            concepto: document.getElementById('pagoConcepto').value,
            monto: document.getElementById('pagoMonto').value,
            metodo_pago: document.getElementById('pagoMetodo').value
        }
        : {
            id_matricula: document.getElementById('pagoMatricula').value,
            concepto: document.getElementById('pagoConcepto').value,
            monto: document.getElementById('pagoMonto').value,
            metodo_pago: document.getElementById('pagoMetodo').value
        };
    const { ok, data } = await enviarPeticion(id ? `/api/pagos/${id}` : '/api/pagos', id ? 'PUT' : 'POST', payload);
    alert(data.mensaje || data.error);
    if (ok) { cancelarEdicionPago(); inicializar(); }
});

function editarPago(id) {
    const pago = cachePagos.find(p => p.id_pago === id);
    if (!pago) return;
    document.getElementById('pagoId').value = pago.id_pago;
    document.getElementById('pagoMatricula').value = pago.id_matricula;
    document.getElementById('pagoMatricula').disabled = true;
    document.getElementById('pagoConcepto').value = pago.concepto;
    document.getElementById('pagoMonto').value = pago.monto;
    document.getElementById('pagoMetodo').value = pago.metodo_pago;
    document.getElementById('btnGuardarPago').textContent = 'Actualizar';
    document.getElementById('btnCancelarPago').classList.remove('d-none');
}

function cancelarEdicionPago() {
    document.getElementById('formPago').reset();
    document.getElementById('pagoId').value = '';
    document.getElementById('pagoMatricula').disabled = false;
    document.getElementById('btnGuardarPago').textContent = 'Cobrar';
    document.getElementById('btnCancelarPago').classList.add('d-none');
}

async function eliminarPago(id) {
    if (!confirm('¿Anular este pago?')) return;
    const { ok, data } = await enviarPeticion(`/api/pagos/${id}`, 'DELETE');
    alert(data.mensaje || data.error);
    if (ok) inicializar();
}

// --- USUARIOS ---
document.getElementById('formUsuario')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('usuId').value;
    const payload = {
        nombre_completo: document.getElementById('usuNombre').value.trim(),
        email: document.getElementById('usuEmail').value.trim(),
        id_rol: document.getElementById('usuRol').value
    };
    const pass = document.getElementById('usuPass').value;
    if (!REGEX_SOLO_LETRAS.test(payload.nombre_completo)) return alert('El nombre completo solo debe contener letras y espacios.');
    if (!REGEX_EMAIL.test(payload.email)) return alert('Ingrese un correo electrónico válido.');
    if ((!id || pass) && pass.length < 6) return alert('La contraseña debe tener al menos 6 caracteres.');
    if (pass) payload.password = pass;

    const { ok, data } = await enviarPeticion(id ? `/api/usuarios/${id}` : '/api/usuarios', id ? 'PUT' : 'POST', payload);
    alert(data.mensaje || data.error);
    if (ok) { cancelarEdicionUsu(); cargarDatosSecretaria(); }
});

function editarUsu(id) {
    const u = cacheUsuarios.find(item => item.id_usuario === id);
    if (!u) return;
    document.getElementById('usuId').value = u.id_usuario;
    document.getElementById('usuNombre').value = u.nombre_completo;
    document.getElementById('usuEmail').value = u.email;
    document.getElementById('usuPass').value = '';
    document.getElementById('usuPass').required = false;
    document.getElementById('usuPass').placeholder = 'Nueva clave (opcional)';
    document.getElementById('usuRol').value = u.id_rol;
    document.getElementById('btnGuardarUsu').textContent = 'Actualizar';
    document.getElementById('btnCancelarUsu').classList.remove('d-none');
}

function cancelarEdicionUsu() {
    document.getElementById('formUsuario').reset();
    document.getElementById('usuId').value = '';
    document.getElementById('usuPass').required = true;
    document.getElementById('usuPass').placeholder = 'Contraseña (mín. 6)';
    document.getElementById('btnGuardarUsu').textContent = 'Crear Usuario';
    document.getElementById('btnCancelarUsu').classList.add('d-none');
}

async function eliminarUsu(id) {
    if (!confirm('¿Desactivar este usuario?')) return;
    const { ok, data } = await enviarPeticion(`/api/usuarios/${id}`, 'DELETE');
    alert(data.mensaje || data.error);
    if (ok) cargarDatosSecretaria();
}

// --- GRADOS ---
document.getElementById('formGrado')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('gradId').value;
    const payload = {
        nombre_grado: document.getElementById('gradNombre').value.trim(),
        seccion: document.getElementById('gradSeccion').value.trim(),
        anio_lectivo: document.getElementById('gradAnio').value,
        cupo_maximo: document.getElementById('gradCupo').value
    };
    if (payload.nombre_grado.length < 2) return alert('El nombre del grado debe tener al menos 2 caracteres.');
    if (!REGEX_SECCION.test(payload.seccion)) return alert('La sección solo debe contener letras (ej. A, B).');
    if (Number(payload.anio_lectivo) < 2000 || Number(payload.anio_lectivo) > 2100) return alert('El año lectivo debe estar entre 2000 y 2100.');
    if (Number(payload.cupo_maximo) < 1 || Number(payload.cupo_maximo) > 200) return alert('El cupo debe estar entre 1 y 200.');
    const { ok, data } = await enviarPeticion(id ? `/api/grados/${id}` : '/api/grados', id ? 'PUT' : 'POST', payload);
    alert(data.mensaje || data.error);
    if (ok) { cancelarEdicionGrad(); cargarDatosSecretaria(); }
});

function editarGrad(id) {
    const g = cacheGrados.find(item => item.id_grado === id);
    if (!g) return;
    document.getElementById('gradId').value = g.id_grado;
    document.getElementById('gradNombre').value = g.nombre_grado;
    document.getElementById('gradSeccion').value = g.seccion;
    document.getElementById('gradAnio').value = g.anio_lectivo;
    document.getElementById('gradCupo').value = g.cupo_maximo;
    document.getElementById('btnGuardarGrad').textContent = 'Actualizar Grado';
    document.getElementById('btnCancelarGrad').classList.remove('d-none');
}

function cancelarEdicionGrad() {
    document.getElementById('formGrado').reset();
    document.getElementById('gradId').value = '';
    document.getElementById('gradAnio').value = '2026';
    document.getElementById('gradCupo').value = '35';
    document.getElementById('btnGuardarGrad').textContent = 'Guardar Grado';
    document.getElementById('btnCancelarGrad').classList.add('d-none');
}

async function eliminarGrad(id) {
    if (!confirm('¿Eliminar este grado?')) return;
    const { ok, data } = await enviarPeticion(`/api/grados/${id}`, 'DELETE');
    alert(data.mensaje || data.error);
    if (ok) cargarDatosSecretaria();
}

// --- MATERIAS ---
document.getElementById('formMateria')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('asigId').value;
    const payload = {
        nombre_materia: document.getElementById('asigNombre').value.trim(),
        id_grado: document.getElementById('asigGrado').value,
        id_docente: document.getElementById('asigDocente').value
    };
    if (payload.nombre_materia.length < 2) return alert('El nombre de la materia debe tener al menos 2 caracteres.');
    const { ok, data } = await enviarPeticion(id ? `/api/materias/${id}` : '/api/materias', id ? 'PUT' : 'POST', payload);
    alert(data.mensaje || data.error);
    if (ok) { cancelarEdicionAsig(); cargarDatosSecretaria(); }
});

function editarAsig(id) {
    const a = cacheMaterias.find(item => item.id_materia === id);
    if (!a) return;
    document.getElementById('asigId').value = a.id_materia;
    document.getElementById('asigNombre').value = a.nombre_materia;
    document.getElementById('asigGrado').value = a.id_grado;
    document.getElementById('asigDocente').value = a.id_docente;
    document.getElementById('btnGuardarAsig').textContent = 'Actualizar Materia';
    document.getElementById('btnCancelarAsig').classList.remove('d-none');
}

function cancelarEdicionAsig() {
    document.getElementById('formMateria').reset();
    document.getElementById('asigId').value = '';
    document.getElementById('btnGuardarAsig').textContent = 'Guardar Materia';
    document.getElementById('btnCancelarAsig').classList.add('d-none');
}

async function eliminarAsig(id) {
    if (!confirm('¿Eliminar esta materia?')) return;
    const { ok, data } = await enviarPeticion(`/api/materias/${id}`, 'DELETE');
    alert(data.mensaje || data.error);
    if (ok) cargarDatosSecretaria();
}

// --- DOCENTE ---
async function cargarDatosDocente() {
    const idGrado = document.getElementById('docenteGrado').value;

    const { data: lista } = await enviarPeticion(`/api/docente/lista/${idGrado}`);
    document.querySelector('#tablaListaGrado tbody').innerHTML = (lista || []).map(l => `
        <tr><td>${l.identidad}</td><td>${l.apellidos}</td><td>${l.nombres}</td><td>${l.nombre_grado} "${l.seccion}"</td></tr>`).join('');

    const { data: notas } = await enviarPeticion(`/api/docente/notas/${idGrado}`);
    document.querySelector('#tablaNotas tbody').innerHTML = (notas || []).map(n => `
        <tr>
            <td>${n.estudiante}</td><td>${n.nombre_materia}</td>
            <td><input type="number" id="p1_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_1}" min="0" max="100"></td>
            <td><input type="number" id="p2_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_2}" min="0" max="100"></td>
            <td><input type="number" id="p3_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_3}" min="0" max="100"></td>
            <td><input type="number" id="p4_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_4}" min="0" max="100"></td>
            <td class="fw-bold">${parseFloat(n.promedio_final).toFixed(2)}</td>
            <td><button onclick="guardarNota(${n.id_nota})" class="btn btn-sm btn-primary">Guardar</button></td>
        </tr>`).join('');
    cargarAsistenciaDocente();
}

async function guardarNota(idNota) {
    const { ok, data } = await enviarPeticion(`/api/docente/notas/${idNota}`, 'PUT', {
        parcial_1: document.getElementById(`p1_${idNota}`).value,
        parcial_2: document.getElementById(`p2_${idNota}`).value,
        parcial_3: document.getElementById(`p3_${idNota}`).value,
        parcial_4: document.getElementById(`p4_${idNota}`).value
    });
    alert(data.mensaje || data.error);
    if (ok) { cargarDatosDocente(); inicializar(); }
}

async function cargarAsistenciaDocente() {
    const idGrado = document.getElementById('docenteGrado')?.value;
    const inputFecha = document.getElementById('asistFecha');
    if (!idGrado || !inputFecha) return;
    if (!inputFecha.value) {
        const hoy = new Date().toISOString().split('T')[0];
        inputFecha.value = hoy;
        inputFecha.max = hoy;
    }
    const { ok, data } = await enviarPeticion(`/api/docente/asistencia/${idGrado}?fecha=${encodeURIComponent(inputFecha.value)}`);
    if (!ok) return;
    document.querySelector('#tablaAsistenciaDocente tbody').innerHTML = (data.datos || []).map(a => `
        <tr data-matricula="${a.id_matricula}">
            <td>${a.identidad}</td>
            <td>${a.estudiante}</td>
            <td>
                <select class="form-select form-select-sm asist-estado">
                    <option value="Presente" ${a.estado === 'Presente' ? 'selected' : ''}>Presente</option>
                    <option value="Ausente" ${a.estado === 'Ausente' ? 'selected' : ''}>Ausente</option>
                    <option value="Tardanza" ${a.estado === 'Tardanza' ? 'selected' : ''}>Tardanza</option>
                    <option value="Justificada" ${a.estado === 'Justificada' ? 'selected' : ''}>Justificada</option>
                </select>
            </td>
            <td><input type="text" class="form-control form-control-sm asist-obs" maxlength="150" value="${a.observacion || ''}" placeholder="Opcional..."></td>
        </tr>`).join('');
}

async function guardarAsistenciaDocente() {
    const idGrado = document.getElementById('docenteGrado')?.value;
    const fecha = document.getElementById('asistFecha')?.value;
    const filas = Array.from(document.querySelectorAll('#tablaAsistenciaDocente tbody tr'));
    if (!idGrado || !fecha || filas.length === 0) return alert('No hay estudiantes cargados para guardar asistencia.');

    const registros = filas.map(tr => ({
        id_matricula: Number(tr.dataset.matricula),
        estado: tr.querySelector('.asist-estado').value,
        observacion: tr.querySelector('.asist-obs').value.trim()
    }));

    const { ok, data } = await enviarPeticion(`/api/docente/asistencia/${idGrado}`, 'POST', { fecha, registros });
    alert(data.mensaje || data.error);
    if (ok) cargarAsistenciaDocente();
}

// --- REPORTES CON FILTROS ---
function cargarTodosLosReportes() {
    cargarReporteMatriculas();
    cargarReportePagos();
    cargarReporteNotas();
    cargarReporteAsistencia();
}

async function cargarReporteAsistencia() {
    const params = new URLSearchParams({
        fecha_inicio: document.getElementById('repAsistInicio')?.value || '',
        fecha_fin: document.getElementById('repAsistFin')?.value || '',
        id_grado: document.getElementById('repAsistGrado')?.value || '',
        estado: document.getElementById('repAsistEstado')?.value || ''
    });
    const { ok, data } = await enviarPeticion(`/api/reportes/asistencia?${params}`);
    if (!ok) return;
    document.getElementById('resumenRepAsistencia').textContent =
        `Registros: ${data.resumen.total_registros} | Presentes: ${data.resumen.presentes} | Ausentes: ${data.resumen.ausentes} | Tardanzas: ${data.resumen.tardanzas} | Justificadas: ${data.resumen.justificadas}`;
    document.querySelector('#tablaRepAsistencia tbody').innerHTML = data.datos.map(r => `
        <tr>
            <td>${r.fecha}</td>
            <td>${r.identidad}</td>
            <td>${r.estudiante}</td>
            <td>${r.nombre_grado} "${r.seccion}"</td>
            <td><span class="badge ${r.estado === 'Presente' ? 'bg-success' : r.estado === 'Ausente' ? 'bg-danger' : 'bg-warning text-dark'}">${r.estado}</span></td>
            <td>${r.observacion || '-'}</td>
        </tr>`).join('');
}

async function cargarReporteMatriculas() {
    const params = new URLSearchParams({
        id_grado: document.getElementById('repMatGrado').value,
        estado: document.getElementById('repMatEstado').value,
        busqueda: document.getElementById('repMatBusqueda').value
    });
    const { ok, data } = await enviarPeticion(`/api/reportes/matriculas?${params}`);
    if (!ok) return;
    document.getElementById('resumenRepMatriculas').textContent =
        `Total: ${data.resumen.total_registros} | Activas: ${data.resumen.activas} | Retiradas: ${data.resumen.retiradas} | Total recaudado: L ${data.resumen.total_monto.toFixed(2)}`;
    document.querySelector('#tablaRepMatriculas tbody').innerHTML = data.datos.map(r => `
        <tr>
            <td>${r.id_matricula}</td><td>${r.identidad}</td><td>${r.estudiante}</td>
            <td>${r.nombre_grado} "${r.seccion}"</td><td>${r.fecha_matricula.split('T')[0]}</td>
            <td>L ${parseFloat(r.monto_matricula).toFixed(2)}</td><td>${r.estado_matricula}</td>
        </tr>`).join('');
}

async function cargarReportePagos() {
    const params = new URLSearchParams({
        fecha_inicio: document.getElementById('repPagInicio').value,
        fecha_fin: document.getElementById('repPagFin').value,
        metodo_pago: document.getElementById('repPagMetodo').value,
        id_grado: document.getElementById('repPagGrado').value
    });
    const { ok, data } = await enviarPeticion(`/api/reportes/pagos?${params}`);
    if (!ok) return;
    document.getElementById('resumenRepPagos').textContent =
        `Recibos encontrados: ${data.resumen.total_recibos} | Total ingresos filtrados: L ${data.resumen.total_ingresos.toFixed(2)}`;
    document.querySelector('#tablaRepPagos tbody').innerHTML = data.datos.map(r => `
        <tr>
            <td>${r.recibo_numero}</td><td>${r.fecha}</td><td>${r.estudiante}</td>
            <td>${r.nombre_grado} "${r.seccion}"</td><td>${r.concepto}</td>
            <td>${r.metodo_pago}</td><td>L ${parseFloat(r.monto).toFixed(2)}</td>
        </tr>`).join('');
}

async function cargarReporteNotas() {
    const params = new URLSearchParams({
        id_grado: document.getElementById('repNotGrado').value,
        estado_academico: document.getElementById('repNotEstado').value,
        busqueda: document.getElementById('repNotBusqueda').value
    });
    const { ok, data } = await enviarPeticion(`/api/reportes/notas?${params}`);
    if (!ok) return;
    document.getElementById('resumenRepNotas').textContent =
        `Registros: ${data.resumen.total_registros} | Aprobados: ${data.resumen.aprobados} | Reprobados: ${data.resumen.reprobados} | Promedio general: ${data.resumen.promedio_general}%`;
    document.querySelector('#tablaRepNotas tbody').innerHTML = data.datos.map(r => `
        <tr>
            <td>${r.estudiante}</td><td>${r.nombre_grado} "${r.seccion}"</td><td>${r.nombre_materia}</td>
            <td>${r.parcial_1}</td><td>${r.parcial_2}</td><td>${r.parcial_3}</td><td>${r.parcial_4}</td>
            <td class="fw-bold">${parseFloat(r.promedio_final).toFixed(2)}</td>
            <td><span class="badge ${r.estado_academico === 'Aprobado' ? 'bg-success' : 'bg-danger'}">${r.estado_academico}</span></td>
        </tr>`).join('');
}

async function cargarAuditoria() {
    const entidad = document.getElementById('filtroAudEntidad')?.value || '';
    const query = entidad ? `?entidad=${encodeURIComponent(entidad)}` : '';
    const { ok, data } = await enviarPeticion(`/api/auditoria${query}`);
    if (!ok) return;
    document.querySelector('#tablaAuditoria tbody').innerHTML = data.map(a => `
        <tr>
            <td>${new Date(a.fecha_hora).toLocaleString()}</td>
            <td>${a.usuario_nombre}</td>
            <td><span class="badge bg-secondary">${a.rol}</span></td>
            <td><span class="badge bg-info text-dark">${a.accion}</span></td>
            <td>${a.entidad}</td>
            <td>${a.id_registro ?? '-'}</td>
            <td>${a.detalle || '-'}</td>
        </tr>`).join('');
}

document.getElementById('formCambiarClave')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const alerta = document.getElementById('alertaClave');
    alerta.classList.add('d-none');

    const password_actual = document.getElementById('claveActual').value;
    const password_nueva = document.getElementById('claveNueva').value;
    const confirmar = document.getElementById('claveConfirmar').value;

    if (password_nueva !== confirmar) {
        alerta.textContent = 'La nueva contraseña y la confirmación no coinciden.';
        alerta.classList.remove('d-none');
        return;
    }

    const { ok, data } = await enviarPeticion('/api/perfil/password', 'PUT', { password_actual, password_nueva });
    if (!ok) {
        alerta.textContent = data.error || 'No se pudo actualizar la contraseña.';
        alerta.classList.remove('d-none');
        return;
    }
    e.target.reset();
    bootstrap.Modal.getInstance(document.getElementById('modalCambiarClave'))?.hide();
    alert(data.mensaje);
});

function generarReciboPDF(idPago) {
    const p = cachePagos.find(x => x.id_pago === idPago);
    if (!p) return alert('Pago no encontrado.');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ format: 'a5', orientation: 'landscape' });

    doc.setFillColor(15, 41, 74);
    doc.rect(0, 0, 210, 26, 'F');
    doc.setFillColor(197, 155, 39);
    doc.rect(0, 26, 210, 2, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text('SISTEMA ESCOLAR BILINGÜE', 14, 12);
    doc.setFontSize(9);
    doc.text('COMPROBANTE OFICIAL DE PAGO', 14, 20);
    doc.text(`Recibo N.º: ${p.recibo_numero}`, 196, 16, { align: 'right' });

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    const fechaTxt = p.fecha_pago ? new Date(p.fecha_pago).toLocaleString() : new Date().toLocaleDateString();
    doc.text(`Fecha de emisión: ${fechaTxt}`, 14, 40);
    doc.text(`Estudiante: ${p.estudiante}`, 14, 50);
    doc.text(`Grado: ${p.nombre_grado}`, 14, 60);
    doc.text(`Concepto: ${p.concepto}`, 14, 70);
    doc.text(`Método de pago: ${p.metodo_pago}`, 14, 80);

    doc.setFillColor(243, 245, 248);
    doc.rect(14, 88, 182, 16, 'F');
    doc.setFontSize(12);
    doc.text(`TOTAL PAGADO: L ${parseFloat(p.monto).toFixed(2)}`, 20, 99);

    doc.setFontSize(9);
    doc.line(14, 125, 85, 125);
    doc.text('Firma / Sello de Caja', 30, 131);
    doc.line(125, 125, 196, 125);
    doc.text('Recibido Conforme', 142, 131);

    doc.save(`Recibo_${p.recibo_numero}.pdf`);
}

async function consultarEstadoCuenta() {
    const idMat = document.getElementById('estCuentaMatricula')?.value;
    if (!idMat) return;
    const { ok, data } = await enviarPeticion(`/api/pagos/estado-cuenta/${idMat}`);
    if (!ok) return alert(data.error || 'No se pudo consultar el estado de cuenta.');

    const cont = document.getElementById('resultadoEstadoCuenta');
    cont.classList.remove('d-none');
    const badgesMeses = data.meses.map(m =>
        `<span class="badge ${m.pagado ? 'bg-success' : 'bg-secondary'} me-1 mb-1">${m.mes}: ${m.pagado ? 'Pagado' : 'Pendiente'}</span>`
    ).join('');

    cont.innerHTML = `
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-2">
            <div>
                <strong>${data.matricula.estudiante}</strong> (${data.matricula.identidad}) ·
                ${data.matricula.nombre_grado} "${data.matricula.seccion}"
            </div>
            <div class="fw-bold text-success">Total Abonado: L ${data.total_pagado.toFixed(2)}</div>
        </div>
        <div class="mb-2">
            <span class="badge ${data.matricula_pagada ? 'bg-primary' : 'bg-warning text-dark'} me-2">
                Matrícula: ${data.matricula_pagada ? 'Pagada' : 'Sin registro'}
            </span>
            ${badgesMeses}
        </div>
        <div class="small text-muted">Pagos registrados: ${data.pagos.length}</div>
    `;
}

async function generarBoletaPDF() {
    const idMat = document.getElementById('boletaMatricula')?.value;
    const mat = cacheMatriculas.find(m => String(m.id_matricula) === String(idMat));
    if (!mat) return alert('Seleccione un estudiante matriculado.');

    const params = new URLSearchParams({ id_grado: mat.id_grado, busqueda: mat.estudiante });
    const { ok, data } = await enviarPeticion(`/api/reportes/notas?${params}`);
    if (!ok) return alert(data.error || 'Error al obtener calificaciones.');

    const notasAlumno = (data.datos || []).filter(n => n.identidad === mat.identidad);
    if (notasAlumno.length === 0) return alert('El estudiante aún no tiene materias o notas registradas en este grado.');

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFillColor(15, 41, 74);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setFillColor(197, 155, 39);
    doc.rect(0, 28, 210, 2, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text('SISTEMA ESCOLAR BILINGÜE', 14, 13);
    doc.setFontSize(10);
    doc.text('BOLETA OFICIAL DE CALIFICACIONES 2026', 14, 22);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    doc.text(`Estudiante: ${mat.estudiante}`, 14, 40);
    doc.text(`Identidad: ${mat.identidad}`, 14, 47);
    doc.text(`Grado y Sección: ${mat.nombre_grado} "${mat.seccion}"`, 14, 54);
    doc.text(`Fecha de emisión: ${new Date().toLocaleDateString()}`, 145, 40);

    const filas = notasAlumno.map(n => [
        n.nombre_materia,
        n.parcial_1,
        n.parcial_2,
        n.parcial_3,
        n.parcial_4,
        parseFloat(n.promedio_final).toFixed(2),
        n.estado_academico
    ]);

    doc.autoTable({
        head: [['Materia', 'I Parcial', 'II Parcial', 'III Parcial', 'IV Parcial', 'Promedio', 'Estado']],
        body: filas,
        startY: 62,
        headStyles: { fillColor: [15, 41, 74] },
        styles: { fontSize: 9 }
    });

    const promGeneral = (notasAlumno.reduce((s, n) => s + Number(n.promedio_final || 0), 0) / notasAlumno.length).toFixed(2);
    const finalY = doc.lastAutoTable.finalY + 12;
    doc.setFontSize(11);
    doc.text(`Promedio General del Estudiante: ${promGeneral}%`, 14, finalY);

    doc.setFontSize(9);
    doc.line(20, finalY + 26, 85, finalY + 26);
    doc.text('Dirección Académica', 35, finalY + 32);
    doc.line(125, finalY + 26, 190, finalY + 26);
    doc.text('Secretaría General', 142, finalY + 32);

    doc.save(`Boleta_${mat.identidad}.pdf`);
}

function descargarPlantillaEstudiantes() {
    const plantilla = [{
        identidad: '0801201200999',
        nombres: 'Lucía Fernanda',
        apellidos: 'Mejía',
        fecha_nacimiento: '2012-04-15',
        encargado_nombre: 'Carlos Mejía',
        encargado_telefono: '99887766'
    }];
    const ws = XLSX.utils.json_to_sheet(plantilla);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Estudiantes');
    XLSX.writeFile(wb, 'Plantilla_Importar_Estudiantes.xlsx');
}

async function importarEstudiantesExcel(event) {
    const archivo = event.target.files?.[0];
    if (!archivo) return;
    try {
        const buffer = await archivo.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const hoja = wb.Sheets[wb.SheetNames[0]];
        const filas = XLSX.utils.sheet_to_json(hoja, { raw: false });

        if (!filas.length) return alert('El archivo está vacío.');
        const { ok, data } = await enviarPeticion('/api/estudiantes/importar', 'POST', { estudiantes: filas });
        alert(data.mensaje + (data.errores?.length ? `\n\nDetalles:\n${data.errores.join('\n')}` : ''));
        if (ok) inicializar();
    } catch (err) {
        alert('No se pudo leer el archivo Excel/CSV.');
    } finally {
        event.target.value = '';
    }
}

document.getElementById('formPromocion')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id_grado_origen = document.getElementById('promOrigen').value;
    const id_grado_destino = document.getElementById('promDestino').value;
    const monto_matricula = document.getElementById('promMonto').value;
    if (!confirm('¿Confirmar promoción de todos los estudiantes activos del grado origen al grado destino?')) return;

    const { ok, data } = await enviarPeticion('/api/grados/promover', 'POST', {
        id_grado_origen,
        id_grado_destino,
        monto_matricula
    });
    alert(data.mensaje || data.error);
    if (ok) inicializar();
});

// --- DIRECTOR / DUEÑO ---
async function cargarResumenDirector() {
    const mes = document.getElementById('dirMesMorosidad')?.value || '';
    const query = mes ? `?mes=${encodeURIComponent(mes)}` : '';
    const { ok, data } = await enviarPeticion(`/api/director/resumen${query}`);
    if (!ok) return;

    document.getElementById('dirIngresosMes').textContent = `L ${Number(data.finanzas.ingresos_mes || 0).toFixed(2)}`;
    document.getElementById('dirRetiros').textContent = data.finanzas.total_retiros;
    document.getElementById('dirTasaAprob').textContent = `${data.academico.tasa_aprobacion}%`;
    document.getElementById('dirPctAsist').textContent = `${data.asistencia.porcentaje_asistencia}%`;

    const selMes = document.getElementById('dirMesMorosidad');
    if (selMes && data.mes_evaluado) selMes.value = data.mes_evaluado;

    document.querySelector('#tablaDirOcupacion tbody').innerHTML = (data.ocupacion_grados || []).map(g => `
        <tr>
            <td>${g.nombre_grado}</td>
            <td>${g.seccion}</td>
            <td>${g.anio_lectivo}</td>
            <td>${g.inscritos}</td>
            <td>${g.cupo_maximo}</td>
            <td style="min-width: 140px;">
                <div class="d-flex align-items-center gap-2">
                    <div class="progress flex-grow-1" style="height: 8px;">
                        <div class="progress-bar ${g.porcentaje >= 90 ? 'bg-danger' : g.porcentaje >= 70 ? 'bg-warning' : 'bg-success'}" style="width: ${g.porcentaje}%"></div>
                    </div>
                    <span class="small fw-semibold">${g.porcentaje}%</span>
                </div>
            </td>
        </tr>`).join('');

    document.getElementById('resumenDirMorosidad').textContent =
        `Mes evaluado: ${data.mes_evaluado} | Al día: ${data.morosidad.al_dia} | Pendientes de pago: ${data.morosidad.pendientes}`;
    document.querySelector('#tablaDirMorosidad tbody').innerHTML = (data.morosidad.lista_pendientes || []).map(p => `
        <tr>
            <td>${p.identidad}</td>
            <td>${p.estudiante}</td>
            <td>${p.nombre_grado} "${p.seccion}"</td>
            <td>${p.encargado_nombre}</td>
            <td>${p.encargado_telefono}</td>
        </tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted">Todos los estudiantes activos están al día en este mes.</td></tr>';

    document.querySelector('#tablaDirAlertas tbody').innerHTML = (data.alertas_auditoria || []).map(a => `
        <tr>
            <td>${new Date(a.fecha_hora).toLocaleString()}</td>
            <td>${a.usuario_nombre}</td>
            <td><span class="badge bg-secondary">${a.rol}</span></td>
            <td><span class="badge ${a.accion === 'ELIMINAR' ? 'bg-danger' : 'bg-warning text-dark'}">${a.accion}</span></td>
            <td>${a.entidad}</td>
            <td>${a.detalle || '-'}</td>
        </tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted">Sin alertas recientes registradas.</td></tr>';

    document.getElementById('resumenDirAcademico').textContent =
        `Notas evaluadas: ${data.academico.total_notas} | Aprobados: ${data.academico.aprobados} | Reprobados: ${data.academico.reprobados} | Tasa de aprobación: ${data.academico.tasa_aprobacion}%`;
    document.querySelector('#tablaDirRiesgo tbody').innerHTML = (data.academico.riesgo || []).map(r => `
        <tr>
            <td>${r.identidad}</td>
            <td>${r.estudiante}</td>
            <td>${r.nombre_grado} "${r.seccion}"</td>
            <td>${r.nombre_materia}</td>
            <td class="fw-bold text-danger">${parseFloat(r.promedio_final).toFixed(2)}%</td>
        </tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted">No hay estudiantes en riesgo académico.</td></tr>';

    document.getElementById('resumenDirAsistencia').textContent =
        `Registros: ${data.asistencia.total} | Presentes: ${data.asistencia.presentes} | Ausentes: ${data.asistencia.ausentes} | Tardanzas: ${data.asistencia.tardanzas} | Justificadas: ${data.asistencia.justificadas}`;
    document.querySelector('#tablaDirAusentismo tbody').innerHTML = (data.asistencia.ausentismo || []).map(a => `
        <tr>
            <td>${a.identidad}</td>
            <td>${a.estudiante}</td>
            <td>${a.nombre_grado} "${a.seccion}"</td>
            <td><span class="badge ${a.faltas > 0 ? 'bg-danger' : 'bg-secondary'}">${a.faltas}</span></td>
            <td><span class="badge ${a.tardanzas > 0 ? 'bg-warning text-dark' : 'bg-secondary'}">${a.tardanzas}</span></td>
        </tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted">Sin faltas ni tardanzas registradas.</td></tr>';

    if (window.Chart) {
        const ctxMet = document.getElementById('chartMetodosPago');
        if (ctxMet) {
            if (chartMetodosInst) chartMetodosInst.destroy();
            const labelsMet = (data.finanzas.por_metodo || []).map(m => m.metodo_pago);
            const valsMet = (data.finanzas.por_metodo || []).map(m => m.total);
            chartMetodosInst = new Chart(ctxMet, {
                type: 'doughnut',
                data: {
                    labels: labelsMet.length ? labelsMet : ['Sin pagos'],
                    datasets: [{
                        data: valsMet.length ? valsMet : [1],
                        backgroundColor: valsMet.length ? ['#0f294a', '#c59b27', '#15803d'] : ['#cbd5e1']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom' } }
                }
            });
        }

        const ctxOcu = document.getElementById('chartOcupacionGrados');
        if (ctxOcu) {
            if (chartOcupacionInst) chartOcupacionInst.destroy();
            const grados = data.ocupacion_grados || [];
            chartOcupacionInst = new Chart(ctxOcu, {
                type: 'bar',
                data: {
                    labels: grados.map(g => `${g.nombre_grado} "${g.seccion}"`),
                    datasets: [
                        { label: 'Inscritos', data: grados.map(g => g.inscritos), backgroundColor: '#0f294a' },
                        { label: 'Cupo Máximo', data: grados.map(g => g.cupo_maximo), backgroundColor: '#e0b84c' }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                    plugins: { legend: { position: 'bottom' } }
                }
            });
        }
    }
}

async function cargarAuditoriaDirector() {
    const entidad = document.getElementById('filtroDirAudEntidad')?.value || '';
    const query = entidad ? `?entidad=${encodeURIComponent(entidad)}` : '';
    const { ok, data } = await enviarPeticion(`/api/auditoria${query}`);
    if (!ok) return;
    document.querySelector('#tablaDirAuditoria tbody').innerHTML = data.map(a => `
        <tr>
            <td>${new Date(a.fecha_hora).toLocaleString()}</td>
            <td>${a.usuario_nombre}</td>
            <td><span class="badge bg-secondary">${a.rol}</span></td>
            <td><span class="badge bg-info text-dark">${a.accion}</span></td>
            <td>${a.entidad}</td>
            <td>${a.id_registro ?? '-'}</td>
            <td>${a.detalle || '-'}</td>
        </tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted">Sin eventos registrados.</td></tr>';
}

inicializar();
