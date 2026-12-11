const METODOS_PAGO_VALIDOS = ['Efectivo', 'Transferencia', 'Tarjeta'];
const ESTADOS_MATRICULA_VALIDOS = ['Activa', 'Retirada'];

function validarCamposEstudiante(body) {
    const { identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono } = body || {};
    if (!identidad?.trim() || !nombres?.trim() || !apellidos?.trim() || !fecha_nacimiento || !encargado_nombre?.trim() || !encargado_telefono?.trim()) {
        return 'Todos los campos del estudiante son obligatorios.';
    }
    return null;
}

function tieneCupoDisponible(activas, cupoMaximo) {
    return Number(activas) < Number(cupoMaximo);
}

function validarPago({ id_matricula, concepto, monto, metodo_pago }, requiereMatricula = true) {
    const montoNum = Number(monto);
    if ((requiereMatricula && !id_matricula) || !concepto?.trim() || !Number.isFinite(montoNum) || montoNum <= 0 || !METODOS_PAGO_VALIDOS.includes(metodo_pago)) {
        return 'Matrícula, concepto, monto (> 0) y método de pago válido son obligatorios.';
    }
    return null;
}

function validarNotas(notasArray) {
    const nums = (notasArray || []).map(Number);
    if (nums.length !== 4 || nums.some(n => !Number.isFinite(n) || n < 0 || n > 100)) {
        return { valido: false, error: 'Regla de negocio: Las notas deben ser números entre 0 y 100.' };
    }
    return { valido: true, notas: nums };
}

function calcularPromedioYEstado(notasArray) {
    const suma = notasArray.reduce((acc, n) => acc + Number(n), 0);
    const promedio = Number((suma / notasArray.length).toFixed(2));
    return {
        promedio,
        estado: promedio >= 70 ? 'Aprobado' : 'Reprobado'
    };
}

module.exports = {
    METODOS_PAGO_VALIDOS,
    ESTADOS_MATRICULA_VALIDOS,
    validarCamposEstudiante,
    tieneCupoDisponible,
    validarPago,
    validarNotas,
    calcularPromedioYEstado
};
