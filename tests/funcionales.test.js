const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../backend/server');
const db = require('../backend/config/db');

let server;
let baseUrl;
let tokenSecretaria;
let tokenDocente;

test.before(async () => {
    await new Promise(resolve => {
        server = app.listen(0, () => {
            const { port } = server.address();
            baseUrl = `http://127.0.0.1:${port}/api`;
            resolve();
        });
    });

    const resSec = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'secretaria@escuela.edu', password: '123456' })
    });
    tokenSecretaria = (await resSec.json()).token;

    const resDoc = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'docente@escuela.edu', password: '123456' })
    });
    tokenDocente = (await resDoc.json()).token;
});

test.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    await db.end();
});

test('HU-01: Login rechaza credenciales inválidas y protege rutas sin token', async () => {
    const badLogin = await fetch(`${baseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'secretaria@escuela.edu', password: 'incorrecta' })
    });
    assert.equal(badLogin.status, 401);

    const noToken = await fetch(`${baseUrl}/dashboard`);
    assert.equal(noToken.status, 403);
});

test('HU-02: Control de permisos por rol bloquea rutas de Secretaría para Docente', async () => {
    const res = await fetch(`${baseUrl}/estudiantes`, {
        headers: { Authorization: `Bearer ${tokenDocente}` }
    });
    assert.equal(res.status, 403);
});

test('HU-03: Dashboard retorna indicadores numéricos válidos', async () => {
    const res = await fetch(`${baseUrl}/dashboard`, {
        headers: { Authorization: `Bearer ${tokenSecretaria}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok('total_estudiantes' in data);
    assert.ok('matriculas_activas' in data);
    assert.ok('ingresos_totales' in data);
    assert.ok('promedio_academico' in data);
});

test('HU-04: CRUD completo de Grados funciona y valida datos', async () => {
    const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenSecretaria}`
    };

    const crear = await fetch(`${baseUrl}/grados`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ nombre_grado: 'Grado Test QA', seccion: 'Q', anio_lectivo: 2026, cupo_maximo: 25 })
    });
    assert.equal(crear.status, 201);

    const listar = await fetch(`${baseUrl}/grados`, { headers });
    const grados = await listar.json();
    const creado = grados.find(g => g.nombre_grado === 'Grado Test QA');
    assert.ok(creado);

    const actualizar = await fetch(`${baseUrl}/grados/${creado.id_grado}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ nombre_grado: 'Grado Test QA Edit', seccion: 'Q', anio_lectivo: 2026, cupo_maximo: 30 })
    });
    assert.equal(actualizar.status, 200);

    const eliminar = await fetch(`${baseUrl}/grados/${creado.id_grado}`, {
        method: 'DELETE',
        headers
    });
    assert.equal(eliminar.status, 200);
});

test('HU-05: Docente no puede guardar notas fuera del rango 0-100', async () => {
    const res = await fetch(`${baseUrl}/docente/notas/1`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenDocente}`
        },
        body: JSON.stringify({ parcial_1: 110, parcial_2: 80, parcial_3: 80, parcial_4: 80 })
    });
    assert.equal(res.status, 400);
});

test('HU-06: Reportes con filtros retornan datos y resumen calculado', async () => {
    const headers = { Authorization: `Bearer ${tokenSecretaria}` };

    const rMat = await fetch(`${baseUrl}/reportes/matriculas?estado=Activa`, { headers });
    assert.equal(rMat.status, 200);
    const jMat = await rMat.json();
    assert.ok(Array.isArray(jMat.datos));
    assert.ok('total_monto' in jMat.resumen);

    const rPag = await fetch(`${baseUrl}/reportes/pagos`, { headers });
    assert.equal(rPag.status, 200);
    const jPag = await rPag.json();
    assert.ok('total_ingresos' in jPag.resumen);

    const rNot = await fetch(`${baseUrl}/reportes/notas`, { headers });
    assert.equal(rNot.status, 200);
    const jNot = await rNot.json();
    assert.ok('promedio_general' in jNot.resumen);
});
