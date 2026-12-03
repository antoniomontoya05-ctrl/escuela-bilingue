const db = require('../config/db');

exports.listarEstudiantes = async (req, res) => {
    const [rows] = await db.query('SELECT * FROM estudiantes WHERE estado = 1 ORDER BY id_estudiante DESC');
    res.json(rows);
};

exports.crearEstudiante = async (req, res) => {
    const { identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono } = req.body;
    if (!identidad || !nombres || !apellidos) return res.status(400).json({ error: 'Campos obligatorios faltantes.' });
    try {
        await db.query(
            'INSERT INTO estudiantes (identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono) VALUES (?, ?, ?, ?, ?, ?)',
            [identidad, nombres, apellidos, fecha_nacimiento, encargado_nombre, encargado_telefono]
        );
        res.status(201).json({ mensaje: 'Estudiante registrado.' });
    } catch (err) {
        res.status(400).json({ error: 'Error: Verifique que la identidad no esté duplicada.' });
    }
};

exports.eliminarEstudiante = async (req, res) => {
    await db.query('UPDATE estudiantes SET estado = 0 WHERE id_estudiante = ?', [req.params.id]);
    res.json({ mensaje: 'Estudiante dado de baja.' });
};

exports.matricularEstudiante = async (req, res) => {
    const { id_estudiante, id_grado, monto_matricula } = req.body;
    try {
        const [[grado]] = await db.query('SELECT cupo_maximo FROM grados WHERE id_grado = ?', [id_grado]);
        const [[conteo]] = await db.query('SELECT COUNT(*) AS total FROM matriculas WHERE id_grado = ? AND estado_matricula = "Activa"', [id_grado]);

        if (conteo.total >= grado.cupo_maximo) {
            return res.status(400).json({ error: 'Regla de negocio: El grado ha alcanzado su cupo máximo.' });
        }

        const [result] = await db.query(
            'INSERT INTO matriculas (id_estudiante, id_grado, fecha_matricula, monto_matricula) VALUES (?, ?, CURDATE(), ?)',
            [id_estudiante, id_grado, monto_matricula]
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
    const [rows] = await db.query(`
        SELECT m.id_matricula, e.identidad, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
               g.nombre_grado, g.seccion, m.fecha_matricula, m.monto_matricula, m.estado_matricula
        FROM matriculas m
        JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
        JOIN grados g ON m.id_grado = g.id_grado
    `);
    res.json(rows);
};

exports.registrarPago = async (req, res) => {
    const { id_matricula, concepto, monto, metodo_pago } = req.body;
    if (monto <= 0) return res.status(400).json({ error: 'El monto debe ser mayor a 0.' });
    const recibo = 'REC-' + Date.now().toString().slice(-6);
    try {
        await db.query(
            'INSERT INTO pagos (id_matricula, concepto, monto, metodo_pago, recibo_numero) VALUES (?, ?, ?, ?, ?)',
            [id_matricula, concepto, monto, metodo_pago, recibo]
        );
        res.status(201).json({ mensaje: `Pago registrado con recibo ${recibo}` });
    } catch (err) {
        res.status(400).json({ error: 'Error al registrar el pago.' });
    }
};

exports.listarPagos = async (req, res) => {
    const [rows] = await db.query(`
        SELECT p.*, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante, g.nombre_grado
        FROM pagos p
        JOIN matriculas m ON p.id_matricula = m.id_matricula
        JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
        JOIN grados g ON m.id_grado = g.id_grado
        ORDER BY p.fecha_pago DESC
    `);
    res.json(rows);
};

exports.listarGrados = async (req, res) => {
    const [rows] = await db.query('SELECT * FROM grados');
    res.json(rows);
};
