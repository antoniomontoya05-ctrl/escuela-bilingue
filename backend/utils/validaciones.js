const METODOS_PAGO_VALIDOS = ['Efectivo', 'Transferencia', 'Tarjeta'];
const ESTADOS_MATRICULA_VALIDOS = ['Activa', 'Retirada'];

const REGEX_SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]{2,60}$/;
const REGEX_IDENTIDAD = /^\d{13}$/;
const REGEX_TELEFONO = /^\d{8}$/;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_ALFANUM_TEXTO = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s.,-]{2,80}$/;
const REGEX_SECCION = /^[A-Za-z]{1,5}$/;

function esFechaValidaNoFutura(fechaStr) {
    if (!fechaStr) return false;
    const fecha = new Date(fechaStr);
    if (Number.isNaN(fecha.getTime())) return false;
    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);
    return fecha <= hoy;
}

function validarCamposEstudiante(body) {
    const { identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono } = body || {};
    if (!identidad?.trim() || !nombres?.trim() || !apellidos?.trim() || !fecha_nacimiento || !encargado_nombre?.trim() || !encargado_telefono?.trim()) {
        return 'Todos los campos del estudiante son obligatorios.';
    }
    if (!REGEX_IDENTIDAD.test(identidad.trim())) {
        return 'La identidad debe contener exactamente 13 dígitos numéricos (sin guiones).';
    }
    if (!REGEX_SOLO_LETRAS.test(nombres.trim()) || !REGEX_SOLO_LETRAS.test(apellidos.trim())) {
        return 'Los nombres y apellidos del estudiante solo deben contener letras y espacios (mínimo 2 caracteres).';
    }
    if (!esFechaValidaNoFutura(fecha_nacimiento)) {
        return 'La fecha de nacimiento no es válida o es futura.';
    }
    if (!REGEX_SOLO_LETRAS.test(encargado_nombre.trim())) {
        return 'El nombre del encargado solo debe contener letras y espacios (mínimo 2 caracteres).';
    }
    if (!REGEX_TELEFONO.test(encargado_telefono.trim())) {
        return 'El teléfono del encargado debe contener exactamente 8 dígitos numéricos.';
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
    if (concepto.trim().length < 3 || !REGEX_ALFANUM_TEXTO.test(concepto.trim())) {
        return 'El concepto del pago debe tener al menos 3 caracteres válidos.';
    }
    return null;
}

function validarUsuario({ nombre_completo, email, password, id_rol }, requierePassword = true) {
    if (!nombre_completo?.trim() || !email?.trim() || !id_rol || (requierePassword && !password)) {
        return 'Nombre completo, correo, rol y contraseña son obligatorios.';
    }
    if (!REGEX_SOLO_LETRAS.test(nombre_completo.trim())) {
        return 'El nombre completo solo debe contener letras y espacios (mínimo 2 caracteres).';
    }
    if (!REGEX_EMAIL.test(email.trim())) {
        return 'El correo electrónico no tiene un formato válido.';
    }
    if (password && String(password).length < 6) {
        return 'La contraseña debe tener al menos 6 caracteres.';
    }
    if (![1, 2, 3].includes(Number(id_rol))) {
        return 'El rol seleccionado no es válido.';
    }
    return null;
}

function validarGrado({ nombre_grado, seccion, anio_lectivo, cupo_maximo }) {
    const anio = Number(anio_lectivo);
    const cupo = Number(cupo_maximo);
    if (!nombre_grado?.trim() || !REGEX_ALFANUM_TEXTO.test(nombre_grado.trim())) {
        return 'El nombre del grado es obligatorio (2 a 80 caracteres válidos).';
    }
    if (!seccion?.trim() || !REGEX_SECCION.test(seccion.trim())) {
        return 'La sección solo debe contener letras (1 a 5 caracteres).';
    }
    if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
        return 'El año lectivo debe ser un número entero entre 2000 y 2100.';
    }
    if (!Number.isInteger(cupo) || cupo < 1 || cupo > 200) {
        return 'El cupo máximo debe ser un número entero entre 1 y 200.';
    }
    return null;
}

function validarMateria({ nombre_materia, id_grado, id_docente }) {
    if (!nombre_materia?.trim() || !REGEX_ALFANUM_TEXTO.test(nombre_materia.trim())) {
        return 'El nombre de la materia es obligatorio (2 a 80 caracteres válidos).';
    }
    if (!Number.isInteger(Number(id_grado)) || Number(id_grado) <= 0 || !Number.isInteger(Number(id_docente)) || Number(id_docente) <= 0) {
        return 'Grado y docente válidos son obligatorios.';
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
    REGEX_SOLO_LETRAS,
    REGEX_IDENTIDAD,
    REGEX_TELEFONO,
    REGEX_EMAIL,
    REGEX_SECCION,
    validarCamposEstudiante,
    tieneCupoDisponible,
    validarPago,
    validarUsuario,
    validarGrado,
    validarMateria,
    validarNotas,
    calcularPromedioYEstado
};
