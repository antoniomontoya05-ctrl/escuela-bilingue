const test = require('node:test');
const assert = require('node:assert/strict');
const {
    validarCamposEstudiante,
    tieneCupoDisponible,
    validarPago,
    validarUsuario,
    validarGrado,
    validarMateria,
    validarNotas,
    calcularPromedioYEstado
} = require('../backend/utils/validaciones');

test('validarCamposEstudiante acepta datos válidos y rechaza formato incorrecto', () => {
    const base = {
        identidad: '0801201200123',
        nombres: 'Sofía',
        apellidos: 'Castillo',
        fecha_nacimiento: '2012-05-14',
        encargado_nombre: 'Roberto Castillo',
        encargado_telefono: '99887766'
    };
    assert.equal(validarCamposEstudiante(base), null);

    assert.match(validarCamposEstudiante({ ...base, identidad: '0801-2012-00123' }), /13 dígitos/i);
    assert.match(validarCamposEstudiante({ ...base, identidad: '08012012' }), /13 dígitos/i);
    assert.match(validarCamposEstudiante({ ...base, nombres: 'Sofia123' }), /letras/i);
    assert.match(validarCamposEstudiante({ ...base, encargado_nombre: 'Roberto 99' }), /letras/i);
    assert.match(validarCamposEstudiante({ ...base, encargado_telefono: '9988776' }), /8 dígitos/i);
    assert.match(validarCamposEstudiante({ ...base, encargado_telefono: '9988abcd' }), /8 dígitos/i);
    assert.match(validarCamposEstudiante({ identidad: '0801', nombres: '   ' }), /obligatorios/i);
});

test('validarUsuario, validarGrado y validarMateria validan formatos correctamente', () => {
    assert.equal(validarUsuario({ nombre_completo: 'María López', email: 'maria@escuela.edu', password: 'secret1', id_rol: 1 }), null);
    assert.equal(validarUsuario({ nombre_completo: 'Dirección General', email: 'director@escuela.edu', password: 'secret1', id_rol: 3 }), null);
    assert.notEqual(validarUsuario({ nombre_completo: 'Dirección General', email: 'director@escuela.edu', password: 'secret1', id_rol: 4 }), null);
    assert.notEqual(validarUsuario({ nombre_completo: 'María 123', email: 'maria@escuela.edu', password: 'secret1', id_rol: 1 }), null);
    assert.notEqual(validarUsuario({ nombre_completo: 'María López', email: 'correo-malo', password: 'secret1', id_rol: 1 }), null);

    assert.equal(validarGrado({ nombre_grado: 'Décimo Grado', seccion: 'A', anio_lectivo: 2026, cupo_maximo: 30 }), null);
    assert.notEqual(validarGrado({ nombre_grado: 'Décimo Grado', seccion: '12', anio_lectivo: 2026, cupo_maximo: 30 }), null);

    assert.equal(validarMateria({ nombre_materia: 'Matemáticas', id_grado: 1, id_docente: 2 }), null);
    assert.notEqual(validarMateria({ nombre_materia: 'M', id_grado: 1, id_docente: 2 }), null);
});

test('tieneCupoDisponible respeta el cupo máximo del grado', () => {
    assert.equal(tieneCupoDisponible(34, 35), true);
    assert.equal(tieneCupoDisponible(35, 35), false);
    assert.equal(tieneCupoDisponible(40, 35), false);
});

test('validarPago exige monto mayor a 0 y método válido', () => {
    assert.equal(validarPago({ id_matricula: 1, concepto: 'Mensualidad', monto: 1200, metodo_pago: 'Efectivo' }), null);
    assert.notEqual(validarPago({ id_matricula: 1, concepto: 'Mensualidad', monto: 0, metodo_pago: 'Efectivo' }), null);
    assert.notEqual(validarPago({ id_matricula: 1, concepto: 'Mensualidad', monto: -50, metodo_pago: 'Efectivo' }), null);
    assert.notEqual(validarPago({ id_matricula: 1, concepto: 'Mensualidad', monto: 500, metodo_pago: 'Crypto' }), null);
});

test('validarNotas rechaza valores fuera de 0 a 100 o no numéricos', () => {
    const valid = validarNotas([80, 90, 85, 95]);
    assert.equal(valid.valido, true);
    assert.deepEqual(valid.notas, [80, 90, 85, 95]);

    assert.equal(validarNotas([-1, 80, 80, 80]).valido, false);
    assert.equal(validarNotas([80, 101, 80, 80]).valido, false);
    assert.equal(validarNotas([80, 'abc', 80, 80]).valido, false);
});

test('calcularPromedioYEstado calcula promedio exacto y estado Aprobado/Reprobado', () => {
    assert.deepEqual(calcularPromedioYEstado([88, 92, 90, 94]), { promedio: 91, estado: 'Aprobado' });
    assert.deepEqual(calcularPromedioYEstado([60, 65, 70, 68]), { promedio: 65.75, estado: 'Reprobado' });
    assert.deepEqual(calcularPromedioYEstado([70, 70, 70, 70]), { promedio: 70, estado: 'Aprobado' });
});
