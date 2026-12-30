const db = require('../config/db');
const { validarNotas, esFechaValidaNoFutura } = require('../utils/validaciones');
const { auditarDesdeReq } = require('../utils/auditoria');

const ESTADOS_ASISTENCIA = ['Presente', 'Ausente', 'Tardanza', 'Justificada'];

exports.listaPorGrado = async (req, res) => {
    const { id_grado } = req.params;
    const [rows] = await db.query(`
        SELECT m.id_matricula, e.identidad, e.nombres, e.apellidos, g.nombre_grado, g.seccion
        FROM matriculas m
        JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
        JOIN grados g ON m.id_grado = g.id_grado
        WHERE m.id_grado = ? AND m.estado_matricula = 'Activa'
          AND EXISTS (
              SELECT 1 FROM materias mat
              WHERE mat.id_grado = g.id_grado AND mat.id_docente = ?
          )
        ORDER BY e.apellidos ASC
    `, [id_grado, req.usuario.id]);
    res.json(rows);
};

exports.obtenerNotasPorGrado = async (req, res) => {
    const { id_grado } = req.params;
    const [rows] = await db.query(`
        SELECT n.id_nota, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
               mat.nombre_materia, n.parcial_1, n.parcial_2, n.parcial_3, n.parcial_4, n.promedio_final
        FROM notas n
        JOIN matriculas m ON n.id_matricula = m.id_matricula
        JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
        JOIN materias mat ON n.id_materia = mat.id_materia
        WHERE m.id_grado = ? AND mat.id_docente = ?
    `, [id_grado, req.usuario.id]);
    res.json(rows);
};

exports.guardarNotas = async (req, res) => {
    const { id_nota } = req.params;
    const validacion = validarNotas([req.body.parcial_1, req.body.parcial_2, req.body.parcial_3, req.body.parcial_4]);
    if (!validacion.valido) {
        return res.status(400).json({ error: validacion.error });
    }

    try {
        const [[notaInfo]] = await db.query(
            `SELECT n.id_nota, mat.id_docente, mat.nombre_materia
             FROM notas n
             JOIN materias mat ON n.id_materia = mat.id_materia
             WHERE n.id_nota = ?`,
            [id_nota]
        );
        if (!notaInfo) return res.status(404).json({ error: 'Registro de nota no encontrado.' });
        if (notaInfo.id_docente !== req.usuario.id) {
            return res.status(403).json({ error: 'No tiene permiso para calificar esta materia.' });
        }

        await db.query(
            'UPDATE notas SET parcial_1 = ?, parcial_2 = ?, parcial_3 = ?, parcial_4 = ? WHERE id_nota = ?',
            [...validacion.notas, id_nota]
        );
        await auditarDesdeReq(
            req,
            'ACTUALIZAR',
            'notas',
            Number(id_nota),
            `Notas ${notaInfo.nombre_materia}: [${validacion.notas.join(', ')}]`
        );
        res.json({ mensaje: 'Calificaciones actualizadas correctamente.' });
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar calificaciones.' });
    }
};

exports.obtenerAsistenciaPorGrado = async (req, res) => {
    const { id_grado } = req.params;
    const fecha = req.query.fecha || new Date().toISOString().split('T')[0];
    if (!esFechaValidaNoFutura(fecha)) {
        return res.status(400).json({ error: 'Fecha de asistencia inválida o futura.' });
    }

    try {
        const [rows] = await db.query(
            `SELECT m.id_matricula, e.identidad, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                    COALESCE(a.estado, 'Presente') AS estado,
                    COALESCE(a.observacion, '') AS observacion
             FROM matriculas m
             JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
             LEFT JOIN asistencias a ON a.id_matricula = m.id_matricula AND a.fecha = ?
             WHERE m.id_grado = ? AND m.estado_matricula = 'Activa'
               AND EXISTS (
                   SELECT 1 FROM materias mat
                   WHERE mat.id_grado = m.id_grado AND mat.id_docente = ?
               )
             ORDER BY e.apellidos ASC, e.nombres ASC`,
            [fecha, id_grado, req.usuario.id]
        );
        res.json({ fecha, datos: rows });
    } catch (error) {
        res.status(500).json({ error: 'Error al cargar lista de asistencia.' });
    }
};

exports.guardarAsistenciaPorGrado = async (req, res) => {
    const { id_grado } = req.params;
    const { fecha, registros } = req.body;

    if (!esFechaValidaNoFutura(fecha)) {
        return res.status(400).json({ error: 'La fecha de asistencia es inválida o futura.' });
    }
    if (!Array.isArray(registros) || registros.length === 0) {
        return res.status(400).json({ error: 'Debe enviar al menos un registro de asistencia.' });
    }

    try {
        const [[tieneAcceso]] = await db.query(
            'SELECT 1 AS ok FROM materias WHERE id_grado = ? AND id_docente = ? LIMIT 1',
            [id_grado, req.usuario.id]
        );
        if (!tieneAcceso) {
            return res.status(403).json({ error: 'No tiene materias asignadas en este grado.' });
        }

        for (const r of registros) {
            if (!ESTADOS_ASISTENCIA.includes(r.estado)) {
                return res.status(400).json({ error: `Estado de asistencia inválido: ${r.estado}` });
            }
            const obs = r.observacion ? String(r.observacion).trim().slice(0, 150) : null;
            await db.query(
                `INSERT INTO asistencias (id_matricula, fecha, estado, observacion, id_usuario_registro)
                 SELECT m.id_matricula, ?, ?, ?, ?
                 FROM matriculas m
                 WHERE m.id_matricula = ? AND m.id_grado = ? AND m.estado_matricula = 'Activa'
                 ON DUPLICATE KEY UPDATE estado = VALUES(estado), observacion = VALUES(observacion), id_usuario_registro = VALUES(id_usuario_registro)`,
                [fecha, r.estado, obs, req.usuario.id, r.id_matricula, id_grado]
            );
        }

        await auditarDesdeReq(req, 'ACTUALIZAR', 'asistencias', Number(id_grado), `Asistencia ${fecha}: ${registros.length} alumno(s)`);
        res.json({ mensaje: `Asistencia del ${fecha} guardada correctamente.` });
    } catch (error) {
        res.status(500).json({ error: 'Error al guardar la asistencia.' });
    }
};
