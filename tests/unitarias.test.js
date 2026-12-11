const test = require('node:test');
const assert = require('node:assert/strict');
const {
    validarCamposEstudiante,
    tieneCupoDisponible,
    validarPago,
    validarNotas,
    calcularPromedioYEstado
} = require('../backend/utils/validaciones');

test('validarCamposEstudiante acepta datos completos y rechaza faltantes', () => {
    const ok = validarCamposEstudiante({
        identidad: '0801-2012-00123',
        nombres: 'Sofía',
        apellidos: 'Castillo',
        fecha_nacimiento: '2012-05-14',
        encargado_nombre: 'Roberto Castillo',
        encargado_telefono: '9988-7766'
    });
    assert.equal(ok, null);

    const err = validarCamposEstudiante({ identidad: '0801', nombres: '   ' });
    assert.match(err, /obligatorios/i);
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
