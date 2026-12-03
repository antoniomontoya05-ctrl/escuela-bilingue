const token = localStorage.getItem('token');
const usuario = JSON.parse(localStorage.getItem('usuario'));

if (!token || !usuario) window.location.href = 'index.html';

document.getElementById('infoUsuario').textContent = `${usuario.nombre} (${usuario.rol})`;

const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
};

function cerrarSesion() {
    localStorage.clear();
    window.location.href = 'index.html';
}

function exportarExcel(tableId, nombreArchivo) {
    const tabla = document.getElementById(tableId);
    const wb = XLSX.utils.table_to_book(tabla, { sheet: "Reporte" });
    XLSX.writeFile(wb, `${nombreArchivo}_2026.xlsx`);
}

async function inicializar() {
    const resKpi = await fetch('/api/dashboard', { headers });
    const kpi = await resKpi.json();
    document.getElementById('kpiEstudiantes').textContent = kpi.total_estudiantes;
    document.getElementById('kpiMatriculas').textContent = kpi.matriculas_activas;
    document.getElementById('kpiIngresos').textContent = `L ${parseFloat(kpi.ingresos_totales).toFixed(2)}`;
    document.getElementById('kpiPromedio').textContent = `${kpi.promedio_academico}%`;

    if (usuario.rol === 'Secretaria') {
        document.getElementById('panelSecretaria').classList.remove('d-none');
        cargarDatosSecretaria();
    } else if (usuario.rol === 'Docente') {
        document.getElementById('panelDocente').classList.remove('d-none');
        const resGrados = await fetch('/api/grados', { headers });
        const grados = await resGrados.json();
        const select = document.getElementById('docenteGrado');
        select.innerHTML = grados.map(g => `<option value="${g.id_grado}">${g.nombre_grado} - Sección ${g.seccion}</option>`).join('');
        cargarDatosDocente();
    }
}

async function cargarDatosSecretaria() {
    const est = await (await fetch('/api/estudiantes', { headers })).json();
    document.querySelector('#tablaEstudiantes tbody').innerHTML = est.map(e => `
        <tr>
            <td>${e.identidad}</td><td>${e.nombres} ${e.apellidos}</td>
            <td>${e.encargado_nombre}</td><td>${e.encargado_telefono}</td>
            <td><button onclick="eliminarEst(${e.id_estudiante})" class="btn btn-xs btn-danger py-0">Baja</button></td>
        </tr>`).join('');
    document.getElementById('matEstudiante').innerHTML = est.map(e => `<option value="${e.id_estudiante}">${e.identidad} - ${e.nombres} ${e.apellidos}</option>`).join('');

    const grados = await (await fetch('/api/grados', { headers })).json();
    document.getElementById('matGrado').innerHTML = grados.map(g => `<option value="${g.id_grado}">${g.nombre_grado} "${g.seccion}"</option>`).join('');

    const mats = await (await fetch('/api/matriculas', { headers })).json();
    document.querySelector('#tablaMatriculas tbody').innerHTML = mats.map(m => `
        <tr><td>${m.id_matricula}</td><td>${m.identidad}</td><td>${m.estudiante}</td><td>${m.nombre_grado}</td><td>${m.fecha_matricula.split('T')[0]}</td><td>${m.estado_matricula}</td></tr>`).join('');
    document.getElementById('pagoMatricula').innerHTML = mats.map(m => `<option value="${m.id_matricula}">Mat #${m.id_matricula} - ${m.estudiante}</option>`).join('');

    const pagos = await (await fetch('/api/pagos', { headers })).json();
    document.querySelector('#tablaPagos tbody').innerHTML = pagos.map(p => `
        <tr><td>${p.recibo_numero}</td><td>${p.estudiante}</td><td>${p.nombre_grado}</td><td>${p.concepto}</td><td>L ${p.monto}</td><td>${p.metodo_pago}</td></tr>`).join('');
}

document.getElementById('formEstudiante')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/estudiantes', {
        method: 'POST', headers,
        body: JSON.stringify({
            identidad: document.getElementById('estIdentidad').value,
            nombres: document.getElementById('estNombres').value,
            apellidos: document.getElementById('estApellidos').value,
            fecha_nacimiento: document.getElementById('estFecha').value,
            encargado_nombre: document.getElementById('estEncargado').value,
            encargado_telefono: document.getElementById('estTelefono').value
        })
    });
    const data = await res.json();
    alert(data.mensaje || data.error);
    if (res.ok) { e.target.reset(); inicializar(); }
});

async function eliminarEst(id) {
    if (!confirm('¿Dar de baja al estudiante?')) return;
    await fetch(`/api/estudiantes/${id}`, { method: 'DELETE', headers });
    inicializar();
}

document.getElementById('formMatricula')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/matriculas', {
        method: 'POST', headers,
        body: JSON.stringify({
            id_estudiante: document.getElementById('matEstudiante').value,
            id_grado: document.getElementById('matGrado').value,
            monto_matricula: document.getElementById('matMonto').value
        })
    });
    const data = await res.json();
    alert(data.mensaje || data.error);
    if (res.ok) inicializar();
});

document.getElementById('formPago')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/pagos', {
        method: 'POST', headers,
        body: JSON.stringify({
            id_matricula: document.getElementById('pagoMatricula').value,
            concepto: document.getElementById('pagoConcepto').value,
            monto: document.getElementById('pagoMonto').value,
            metodo_pago: document.getElementById('pagoMetodo').value
        })
    });
    const data = await res.json();
    alert(data.mensaje || data.error);
    if (res.ok) { e.target.reset(); inicializar(); }
});

document.getElementById('formUsuario')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await fetch('/api/usuarios', {
        method: 'POST', headers,
        body: JSON.stringify({
            nombre_completo: document.getElementById('usuNombre').value,
            email: document.getElementById('usuEmail').value,
            password: document.getElementById('usuPass').value,
            id_rol: document.getElementById('usuRol').value
        })
    });
    const data = await res.json();
    alert(data.mensaje || data.error);
    if (res.ok) e.target.reset();
});

async function cargarDatosDocente() {
    const idGrado = document.getElementById('docenteGrado').value;

    const lista = await (await fetch(`/api/docente/lista/${idGrado}`, { headers })).json();
    document.querySelector('#tablaListaGrado tbody').innerHTML = lista.map(l => `
        <tr><td>${l.identidad}</td><td>${l.apellidos}</td><td>${l.nombres}</td><td>${l.nombre_grado} "${l.seccion}"</td></tr>`).join('');

    const notas = await (await fetch(`/api/docente/notas/${idGrado}`, { headers })).json();
    document.querySelector('#tablaNotas tbody').innerHTML = notas.map(n => `
        <tr>
            <td>${n.estudiante}</td><td>${n.nombre_materia}</td>
            <td><input type="number" id="p1_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_1}" min="0" max="100"></td>
            <td><input type="number" id="p2_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_2}" min="0" max="100"></td>
            <td><input type="number" id="p3_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_3}" min="0" max="100"></td>
            <td><input type="number" id="p4_${n.id_nota}" class="form-control form-control-sm" value="${n.parcial_4}" min="0" max="100"></td>
            <td class="fw-bold">${parseFloat(n.promedio_final).toFixed(2)}</td>
            <td><button onclick="guardarNota(${n.id_nota})" class="btn btn-sm btn-primary">Guardar</button></td>
        </tr>`).join('');
}

async function guardarNota(idNota) {
    const res = await fetch(`/api/docente/notas/${idNota}`, {
        method: 'PUT', headers,
        body: JSON.stringify({
            parcial_1: document.getElementById(`p1_${idNota}`).value,
            parcial_2: document.getElementById(`p2_${idNota}`).value,
            parcial_3: document.getElementById(`p3_${idNota}`).value,
            parcial_4: document.getElementById(`p4_${idNota}`).value
        })
    });
    const data = await res.json();
    alert(data.mensaje || data.error);
    if (res.ok) { cargarDatosDocente(); inicializar(); }
}

inicializar();
