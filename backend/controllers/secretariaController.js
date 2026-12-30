const db = require('../config/db');
const { auditarDesdeReq } = require('../utils/auditoria');
const {
    ESTADOS_MATRICULA_VALIDOS,
    validarCamposEstudiante,
    tieneCupoDisponible,
    validarPago,
    validarGrado,
    validarMateria
} = require('../utils/validaciones');

exports.listarEstudiantes = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM estudiantes WHERE estado = 1 ORDER BY id_estudiante DESC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: 'Error al listar estudiantes.' });
    }
};

exports.crearEstudiante = async (req, res) => {
    const errorValidacion = validarCamposEstudiante(req.body);
    if (errorValidacion) return res.status(400).json({ error: errorValidacion });

    const { identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono } = req.body;
    try {
        const [result] = await db.query(
            'INSERT INTO estudiantes (identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono) VALUES (?, ?, ?, ?, ?, ?)',
            [identidad.trim(), nombres.trim(), apellidos.trim(), fecha_nacimiento, encargado_nombre.trim(), encargado_telefono.trim()]
        );
        await auditarDesdeReq(req, 'CREAR', 'estudiantes', result.insertId, `${nombres.trim()} ${apellidos.trim()} (${identidad.trim()})`);
        res.status(201).json({ mensaje: 'Estudiante registrado.' });
    } catch (err) {
        res.status(400).json({ error: 'Error: Verifique que la identidad no esté duplicada.' });
    }
};

exports.actualizarEstudiante = async (req, res) => {
    const errorValidacion = validarCamposEstudiante(req.body);
    if (errorValidacion) return res.status(400).json({ error: errorValidacion });

    const { identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono } = req.body;
    try {
        const [result] = await db.query(
            `UPDATE estudiantes
             SET identidad = ?, nombres = ?, apellidos = ?, fecha_nacimiento = ?, encargado_nombre = ?, encargado_telefono = ?
             WHERE id_estudiante = ? AND estado = 1`,
            [identidad.trim(), nombres.trim(), apellidos.trim(), fecha_nacimiento, encargado_nombre.trim(), encargado_telefono.trim(), req.params.id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Estudiante no encontrado.' });
        res.json({ mensaje: 'Estudiante actualizado correctamente.' });
    } catch (err) {
        res.status(400).json({ error: 'Error al actualizar: Verifique que la identidad no esté duplicada.' });
    }
};

exports.eliminarEstudiante = async (req, res) => {
    try {
        const [result] = await db.query('UPDATE estudiantes SET estado = 0 WHERE id_estudiante = ?', [req.params.id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Estudiante no encontrado.' });
        res.json({ mensaje: 'Estudiante dado de baja.' });
    } catch (err) {
        res.status(500).json({ error: 'Error al dar de baja al estudiante.' });
    }
};

exports.matricularEstudiante = async (req, res) => {
    const { id_estudiante, id_grado, monto_matricula } = req.body;
    const monto = Number(monto_matricula);
    if (!id_estudiante || !id_grado || !Number.isFinite(monto) || monto <= 0) {
        return res.status(400).json({ error: 'Estudiante, grado y monto válido (> 0) son obligatorios.' });
    }

    try {
        const [[estudiante]] = await db.query('SELECT id_estudiante FROM estudiantes WHERE id_estudiante = ? AND estado = 1', [id_estudiante]);
        if (!estudiante) return res.status(404).json({ error: 'Estudiante activo no encontrado.' });

        const [[grado]] = await db.query('SELECT cupo_maximo FROM grados WHERE id_grado = ?', [id_grado]);
        if (!grado) return res.status(404).json({ error: 'Grado no encontrado.' });

        const [[conteo]] = await db.query("SELECT COUNT(*) AS total FROM matriculas WHERE id_grado = ? AND estado_matricula = 'Activa'", [id_grado]);
        if (!tieneCupoDisponible(conteo.total, grado.cupo_maximo)) {
            return res.status(400).json({ error: 'Regla de negocio: El grado ha alcanzado su cupo máximo.' });
        }

        const [result] = await db.query(
            'INSERT INTO matriculas (id_estudiante, id_grado, fecha_matricula, monto_matricula) VALUES (?, ?, CURDATE(), ?)',
            [id_estudiante, id_grado, monto]
        );

        const [materias] = await db.query('SELECT id_materia FROM materias WHERE id_grado = ?', [id_grado]);
        for (const m of materias) {
            await db.query('INSERT INTO notas (id_matricula, id_materia) VALUES (?, ?)', [result.insertId, m.id_materia]);
        }

        res.status(201).json({ mensaje: 'Matrícula procesada y asignaturas vinculadas.' });
    } catch (err) {
        res.status(400).json({ error: 'El estudiante ya está matriculado en este grado.' });
    }
};

exports.listarMatriculas = async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT m.id_matricula, m.id_estudiante, m.id_grado, e.identidad,
                   CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                   g.nombre_grado, g.seccion, m.fecha_matricula, m.monto_matricula, m.estado_matricula
            FROM matriculas m
            JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
            JOIN grados g ON m.id_grado = g.id_grado
            ORDER BY m.id_matricula DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: 'Error al listar matrículas.' });
    }
};

exports.actualizarMatricula = async (req, res) => {
    const { monto_matricula, estado_matricula } = req.body;
    const monto = Number(monto_matricula);
    if (!Number.isFinite(monto) || monto <= 0 || !ESTADOS_MATRICULA_VALIDOS.includes(estado_matricula)) {
        return res.status(400).json({ error: 'Monto (> 0) y estado válido (Activa o Retirada) son obligatorios.' });
    }

    try {
        const [[actual]] = await db.query('SELECT id_grado, estado_matricula FROM matriculas WHERE id_matricula = ?', [req.params.id]);
        if (!actual) return res.status(404).json({ error: 'Matrícula no encontrada.' });

        if (actual.estado_matricula !== 'Activa' && estado_matricula === 'Activa') {
            const [[grado]] = await db.query('SELECT cupo_maximo FROM grados WHERE id_grado = ?', [actual.id_grado]);
            const [[conteo]] = await db.query("SELECT COUNT(*) AS total FROM matriculas WHERE id_grado = ? AND estado_matricula = 'Activa'", [actual.id_grado]);
            if (!tieneCupoDisponible(conteo.total, grado.cupo_maximo)) {
                return res.status(400).json({ error: 'Regla de negocio: El grado ha alcanzado su cupo máximo.' });
            }
        }

        await db.query(
            'UPDATE matriculas SET monto_matricula = ?, estado_matricula = ? WHERE id_matricula = ?',
            [monto, estado_matricula, req.params.id]
        );
        res.json({ mensaje: 'Matrícula actualizada correctamente.' });
    } catch (err) {
        res.status(500).json({ error: 'Error al actualizar la matrícula.' });
    }
};

exports.eliminarMatricula = async (req, res) => {
    try {
        const [[pago]] = await db.query('SELECT COUNT(*) AS total FROM pagos WHERE id_matricula = ?', [req.params.id]);
        if (pago.total > 0) {
            return res.status(400).json({ error: 'No se puede eliminar la matrícula porque tiene pagos registrados. Cámbiela a Retirada.' });
        }
        await db.query('DELETE FROM notas WHERE id_matricula = ?', [req.params.id]);
        const [result] = await db.query('DELETE FROM matriculas WHERE id_matricula = ?', [req.params.id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Matrícula no encontrada.' });
        res.json({ mensaje: 'Matrícula eliminada correctamente.' });
    } catch (err) {
        res.status(500).json({ error: 'Error al eliminar la matrícula.' });
    }
};

exports.registrarPago = async (req, res) => {
    const errorPago = validarPago(req.body, true);
    if (errorPago) return res.status(400).json({ error: errorPago });

    const { id_matricula, concepto, monto, metodo_pago } = req.body;
    const montoNum = Number(monto);
    const recibo = 'REC-' + Date.now().toString().slice(-6);
    try {
        const [[matricula]] = await db.query('SELECT estado_matricula FROM matriculas WHERE id_matricula = ?', [id_matricula]);
        if (!matricula) return res.status(404).json({ error: 'Matrícula no encontrada.' });
        if (matricula.estado_matricula !== 'Activa') {
            return res.status(400).json({ error: 'Regla de negocio: Solo se pueden registrar pagos en matrículas activas.' });
        }

        await db.query(
            'INSERT INTO pagos (id_matricula, concepto, monto, metodo_pago, recibo_numero) VALUES (?, ?, ?, ?, ?)',
            [id_matricula, concepto.trim(), montoNum, metodo_pago, recibo]
        );
        res.status(201).json({ mensaje: `Pago registrado con recibo ${recibo}` });
    } catch (err) {
        res.status(400).json({ error: 'Error al registrar el pago.' });
    }
};

exports.listarPagos = async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT p.*, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante, g.nombre_grado
            FROM pagos p
            JOIN matriculas m ON p.id_matricula = m.id_matricula
            JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
            JOIN grados g ON m.id_grado = g.id_grado
            ORDER BY p.fecha_pago DESC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: 'Error al listar pagos.' });
    }
};

exports.actualizarPago = async (req, res) => {
    const errorPago = validarPago(req.body, false);
    if (errorPago) return res.status(400).json({ error: errorPago });

    const { concepto, monto, metodo_pago } = req.body;
    const montoNum = Number(monto);
    try {
        const [result] = await db.query(
            'UPDATE pagos SET concepto = ?, monto = ?, metodo_pago = ? WHERE id_pago = ?',
            [concepto.trim(), montoNum, metodo_pago, req.params.id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Pago no encontrado.' });
        await auditarDesdeReq(req, 'ACTUALIZAR', 'pagos', Number(req.params.id), `${concepto.trim()} - L ${montoNum}`);
        res.json({ mensaje: 'Pago actualizado correctamente.' });
    } catch (err) {
        res.status(500).json({ error: 'Error al actualizar el pago.' });
    }
};

exports.eliminarPago = async (req, res) => {
    try {
        const [result] = await db.query('DELETE FROM pagos WHERE id_pago = ?', [req.params.id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Pago no encontrado.' });
        await auditarDesdeReq(req, 'ELIMINAR', 'pagos', Number(req.params.id), 'Pago anulado');
        res.json({ mensaje: 'Pago anulado correctamente.' });
    } catch (err) {
        res.status(500).json({ error: 'Error al eliminar el pago.' });
    }
};

exports.listarGrados = async (req, res) => {
    try {
        if (req.usuario?.rol === 'Docente') {
            const [rows] = await db.query(
                `SELECT DISTINCT g.*
                 FROM grados g
                 JOIN materias m ON m.id_grado = g.id_grado
                 WHERE m.id_docente = ?
                 ORDER BY g.anio_lectivo DESC, g.nombre_grado ASC, g.seccion ASC`,
                [req.usuario.id]
            );
            return res.json(rows);
        }
        const [rows] = await db.query('SELECT * FROM grados ORDER BY anio_lectivo DESC, nombre_grado ASC, seccion ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: 'Error al listar grados.' });
    }
};

exports.crearGrado = async (req, res) => {
    const errorVal = validarGrado(req.body);
    if (errorVal) return res.status(400).json({ error: errorVal });

    const { nombre_grado, seccion, anio_lectivo, cupo_maximo } = req.body;
    const anio = Number(anio_lectivo);
    const cupo = Number(cupo_maximo);
    try {
        await db.query(
            'INSERT INTO grados (nombre_grado, seccion, anio_lectivo, cupo_maximo) VALUES (?, ?, ?, ?)',
            [nombre_grado.trim(), seccion.trim(), anio, cupo]
        );
        res.status(201).json({ mensaje: 'Grado registrado correctamente.' });
    } catch (err) {
        res.status(400).json({ error: 'Error al registrar el grado.' });
    }
};

exports.actualizarGrado = async (req, res) => {
    const errorVal = validarGrado(req.body);
    if (errorVal) return res.status(400).json({ error: errorVal });

    const { nombre_grado, seccion, anio_lectivo, cupo_maximo } = req.body;
    const anio = Number(anio_lectivo);
    const cupo = Number(cupo_maximo);
    try {
        const [result] = await db.query(
            'UPDATE grados SET nombre_grado = ?, seccion = ?, anio_lectivo = ?, cupo_maximo = ? WHERE id_grado = ?',
            [nombre_grado.trim(), seccion.trim(), anio, cupo, req.params.id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Grado no encontrado.' });
        res.json({ mensaje: 'Grado actualizado correctamente.' });
    } catch (err) {
        res.status(400).json({ error: 'Error al actualizar el grado.' });
    }
};

exports.eliminarGrado = async (req, res) => {
    try {
        const [[mat]] = await db.query('SELECT COUNT(*) AS total FROM matriculas WHERE id_grado = ?', [req.params.id]);
        const [[asig]] = await db.query('SELECT COUNT(*) AS total FROM materias WHERE id_grado = ?', [req.params.id]);
        if (mat.total > 0 || asig.total > 0) {
            return res.status(400).json({ error: 'No se puede eliminar el grado porque tiene matrículas o materias asociadas.' });
        }
        const [result] = await db.query('DELETE FROM grados WHERE id_grado = ?', [req.params.id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Grado no encontrado.' });
        res.json({ mensaje: 'Grado eliminado correctamente.' });
    } catch (err) {
        res.status(500).json({ error: 'Error al eliminar el grado.' });
    }
};

exports.listarMaterias = async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT mat.id_materia, mat.nombre_materia, mat.id_grado, mat.id_docente,
                   g.nombre_grado, g.seccion, u.nombre_completo AS docente
            FROM materias mat
            JOIN grados g ON mat.id_grado = g.id_grado
            JOIN usuarios u ON mat.id_docente = u.id_usuario
            ORDER BY g.nombre_grado ASC, mat.nombre_materia ASC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: 'Error al listar materias.' });
    }
};

exports.crearMateria = async (req, res) => {
    const errorVal = validarMateria(req.body);
    if (errorVal) return res.status(400).json({ error: errorVal });

    const { nombre_materia, id_grado, id_docente } = req.body;
    try {
        const [result] = await db.query(
            'INSERT INTO materias (nombre_materia, id_grado, id_docente) VALUES (?, ?, ?)',
            [nombre_materia.trim(), id_grado, id_docente]
        );
        await db.query(
            `INSERT IGNORE INTO notas (id_matricula, id_materia)
             SELECT id_matricula, ? FROM matriculas WHERE id_grado = ? AND estado_matricula = 'Activa'`,
            [result.insertId, id_grado]
        );
        res.status(201).json({ mensaje: 'Materia registrada y vinculada a matrículas activas.' });
    } catch (err) {
        res.status(400).json({ error: 'Error al registrar la materia.' });
    }
};

exports.actualizarMateria = async (req, res) => {
    const errorVal = validarMateria(req.body);
    if (errorVal) return res.status(400).json({ error: errorVal });

    const { nombre_materia, id_grado, id_docente } = req.body;
    try {
        const [result] = await db.query(
            'UPDATE materias SET nombre_materia = ?, id_grado = ?, id_docente = ? WHERE id_materia = ?',
            [nombre_materia.trim(), id_grado, id_docente, req.params.id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Materia no encontrada.' });
        res.json({ mensaje: 'Materia actualizada correctamente.' });
    } catch (err) {
        res.status(400).json({ error: 'Error al actualizar la materia.' });
    }
};

exports.eliminarMateria = async (req, res) => {
    try {
        const [[nota]] = await db.query('SELECT COUNT(*) AS total FROM notas WHERE id_materia = ?', [req.params.id]);
        if (nota.total > 0) {
            return res.status(400).json({ error: 'No se puede eliminar la materia porque tiene calificaciones registradas.' });
        }
        const [result] = await db.query('DELETE FROM materias WHERE id_materia = ?', [req.params.id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Materia no encontrada.' });
        res.json({ mensaje: 'Materia eliminada correctamente.' });
    } catch (err) {
        res.status(500).json({ error: 'Error al eliminar la materia.' });
    }
};
