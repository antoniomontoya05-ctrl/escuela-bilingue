const db = require('../config/db');
const { validarNotas } = require('../utils/validaciones');
const { auditarDesdeReq } = require('../utils/auditoria');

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
