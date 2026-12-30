const db = require('../config/db');

/**
 * Registra un evento en la bitácora de auditoría sin interrumpir la operación principal si falla.
 */
async function registrarAuditoria({ id_usuario = null, usuario_nombre = 'Sistema', rol = 'Sistema', accion, entidad, id_registro = null, detalle = null }) {
    try {
        await db.query(
            `INSERT INTO auditoria (id_usuario, usuario_nombre, rol, accion, entidad, id_registro, detalle)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [id_usuario, String(usuario_nombre).slice(0, 120), String(rol).slice(0, 40), accion, entidad, id_registro, detalle ? String(detalle).slice(0, 255) : null]
        );
    } catch (err) {
        console.error('Error registrando auditoría:', err.message);
    }
}

/**
 * Atajo para registrar auditoría a partir de una petición autenticada (req.usuario).
 */
function auditarDesdeReq(req, accion, entidad, id_registro = null, detalle = null) {
    const u = req.usuario || {};
    return registrarAuditoria({
        id_usuario: u.id || null,
        usuario_nombre: u.nombre || 'Usuario',
        rol: u.rol || 'Desconocido',
        accion,
        entidad,
        id_registro,
        detalle
    });
}

module.exports = { registrarAuditoria, auditarDesdeReq };
