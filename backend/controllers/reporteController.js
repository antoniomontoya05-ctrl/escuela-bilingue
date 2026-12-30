const db = require('../config/db');

exports.obtenerDashboard = async (req, res) => {
    try {
        const [[estudiantes]] = await db.query('SELECT COUNT(*) AS total FROM estudiantes WHERE estado = 1');
        const [[matriculas]] = await db.query("SELECT COUNT(*) AS total FROM matriculas WHERE estado_matricula = 'Activa'");
        const [[ingresos]] = await db.query('SELECT IFNULL(SUM(monto), 0) AS total FROM pagos');
        const [[promedioGeneral]] = await db.query('SELECT IFNULL(ROUND(AVG(promedio_final), 2), 0) AS promedio FROM notas');

        res.json({
            total_estudiantes: estudiantes.total,
            matriculas_activas: matriculas.total,
            ingresos_totales: ingresos.total,
            promedio_academico: promedioGeneral.promedio
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al cargar indicadores del dashboard.' });
    }
};

exports.reporteMatriculas = async (req, res) => {
    const { id_grado, estado, busqueda } = req.query;
    const condiciones = [];
    const params = [];

    if (req.usuario?.rol === 'Docente') {
        condiciones.push('mat.id_docente = ?');
        params.push(req.usuario.id);
    }
    if (id_grado) {
        condiciones.push('m.id_grado = ?');
        params.push(id_grado);
    }
    if (estado) {
        condiciones.push('m.estado_matricula = ?');
        params.push(estado);
    }
    if (busqueda?.trim()) {
        condiciones.push("(e.identidad LIKE ? OR CONCAT(e.nombres, ' ', e.apellidos) LIKE ?)");
        const term = `%${busqueda.trim()}%`;
        params.push(term, term);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    try {
        const [rows] = await db.query(`
            SELECT m.id_matricula, e.identidad, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                   g.nombre_grado, g.seccion, m.fecha_matricula, m.monto_matricula, m.estado_matricula
            FROM matriculas m
            JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
            JOIN grados g ON m.id_grado = g.id_grado
            ${where}
            ORDER BY m.fecha_matricula DESC, m.id_matricula DESC
        `, params);

        const totalMonto = rows.reduce((sum, r) => sum + Number(r.monto_matricula || 0), 0);
        const activas = rows.filter(r => r.estado_matricula === 'Activa').length;

        res.json({
            datos: rows,
            resumen: {
                total_registros: rows.length,
                activas,
                retiradas: rows.length - activas,
                total_monto: Number(totalMonto.toFixed(2))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al generar reporte de matrículas.' });
    }
};

exports.reportePagos = async (req, res) => {
    const { fecha_inicio, fecha_fin, metodo_pago, id_grado } = req.query;
    const condiciones = [];
    const params = [];

    if (fecha_inicio) {
        condiciones.push('DATE(p.fecha_pago) >= ?');
        params.push(fecha_inicio);
    }
    if (fecha_fin) {
        condiciones.push('DATE(p.fecha_pago) <= ?');
        params.push(fecha_fin);
    }
    if (metodo_pago) {
        condiciones.push('p.metodo_pago = ?');
        params.push(metodo_pago);
    }
    if (req.usuario?.rol === 'Docente') {
        condiciones.push('mat.id_docente = ?');
        params.push(req.usuario.id);
    }
    if (id_grado) {
        condiciones.push('m.id_grado = ?');
        params.push(id_grado);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    try {
        const [rows] = await db.query(`
            SELECT p.id_pago, p.recibo_numero, DATE_FORMAT(p.fecha_pago, '%Y-%m-%d') AS fecha,
                   CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                   g.nombre_grado, g.seccion, p.concepto, p.monto, p.metodo_pago
            FROM pagos p
            JOIN matriculas m ON p.id_matricula = m.id_matricula
            JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
            JOIN grados g ON m.id_grado = g.id_grado
            ${where}
            ORDER BY p.fecha_pago DESC, p.id_pago DESC
        `, params);

        const totalIngresos = rows.reduce((sum, r) => sum + Number(r.monto || 0), 0);

        res.json({
            datos: rows,
            resumen: {
                total_recibos: rows.length,
                total_ingresos: Number(totalIngresos.toFixed(2))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al generar reporte de pagos.' });
    }
};

exports.reporteNotas = async (req, res) => {
    const { id_grado, estado_academico, busqueda } = req.query;
    const condiciones = ["m.estado_matricula = 'Activa'"];
    const params = [];

    if (req.usuario?.rol === 'Docente') {
        condiciones.push('mat.id_docente = ?');
        params.push(req.usuario.id);
    }
    if (id_grado) {
        condiciones.push('m.id_grado = ?');
        params.push(id_grado);
    }
    if (estado_academico === 'Aprobado') {
        condiciones.push('n.promedio_final >= 70');
    } else if (estado_academico === 'Reprobado') {
        condiciones.push('n.promedio_final < 70');
    }
    if (busqueda?.trim()) {
        condiciones.push("(CONCAT(e.nombres, ' ', e.apellidos) LIKE ? OR mat.nombre_materia LIKE ?)");
        const term = `%${busqueda.trim()}%`;
        params.push(term, term);
    }

    const where = `WHERE ${condiciones.join(' AND ')}`;
    try {
        const [rows] = await db.query(`
            SELECT n.id_nota, e.identidad, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                   g.nombre_grado, g.seccion, mat.nombre_materia,
                   n.parcial_1, n.parcial_2, n.parcial_3, n.parcial_4, n.promedio_final,
                   IF(n.promedio_final >= 70, 'Aprobado', 'Reprobado') AS estado_academico
            FROM notas n
            JOIN matriculas m ON n.id_matricula = m.id_matricula
            JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
            JOIN grados g ON m.id_grado = g.id_grado
            JOIN materias mat ON n.id_materia = mat.id_materia
            ${where}
            ORDER BY g.nombre_grado ASC, estudiante ASC, mat.nombre_materia ASC
        `, params);

        const total = rows.length;
        const aprobados = rows.filter(r => Number(r.promedio_final) >= 70).length;
        const promedioGeneral = total > 0
            ? Number((rows.reduce((sum, r) => sum + Number(r.promedio_final || 0), 0) / total).toFixed(2))
            : 0;

        res.json({
            datos: rows,
            resumen: {
                total_registros: total,
                aprobados,
                reprobados: total - aprobados,
                promedio_general: promedioGeneral
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al generar reporte académico.' });
    }
};

exports.listarAuditoria = async (req, res) => {
    const { entidad, accion } = req.query;
    const condiciones = [];
    const params = [];

    if (entidad) {
        condiciones.push('entidad = ?');
        params.push(entidad);
    }
    if (accion) {
        condiciones.push('accion = ?');
        params.push(accion);
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    try {
        const [rows] = await db.query(
            `SELECT id_auditoria, id_usuario, usuario_nombre, rol, accion, entidad, id_registro, detalle, fecha_hora
             FROM auditoria
             ${where}
             ORDER BY id_auditoria DESC
             LIMIT 100`,
            params
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al consultar la bitácora de auditoría.' });
    }
};

exports.reporteAsistencia = async (req, res) => {
    const { id_grado, fecha_inicio, fecha_fin, estado, busqueda } = req.query;
    const condiciones = ["m.estado_matricula = 'Activa'"];
    const params = [];

    if (req.usuario?.rol === 'Docente') {
        condiciones.push('EXISTS (SELECT 1 FROM materias mat WHERE mat.id_grado = g.id_grado AND mat.id_docente = ?)');
        params.push(req.usuario.id);
    }
    if (id_grado) {
        condiciones.push('m.id_grado = ?');
        params.push(id_grado);
    }
    if (fecha_inicio) {
        condiciones.push('a.fecha >= ?');
        params.push(fecha_inicio);
    }
    if (fecha_fin) {
        condiciones.push('a.fecha <= ?');
        params.push(fecha_fin);
    }
    if (estado) {
        condiciones.push('a.estado = ?');
        params.push(estado);
    }
    if (busqueda?.trim()) {
        condiciones.push("(e.identidad LIKE ? OR CONCAT(e.nombres, ' ', e.apellidos) LIKE ?)");
        const term = `%${busqueda.trim()}%`;
        params.push(term, term);
    }

    const where = `WHERE ${condiciones.join(' AND ')}`;
    try {
        const [rows] = await db.query(`
            SELECT DATE_FORMAT(a.fecha, '%Y-%m-%d') AS fecha, e.identidad,
                   CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                   g.nombre_grado, g.seccion, a.estado, COALESCE(a.observacion, '') AS observacion
            FROM asistencias a
            JOIN matriculas m ON a.id_matricula = m.id_matricula
            JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
            JOIN grados g ON m.id_grado = g.id_grado
            ${where}
            ORDER BY a.fecha DESC, g.nombre_grado ASC, estudiante ASC
        `, params);

        const presentes = rows.filter(r => r.estado === 'Presente').length;
        const ausentes = rows.filter(r => r.estado === 'Ausente').length;
        const tardanzas = rows.filter(r => r.estado === 'Tardanza').length;
        const justificadas = rows.filter(r => r.estado === 'Justificada').length;

        res.json({
            datos: rows,
            resumen: {
                total_registros: rows.length,
                presentes,
                ausentes,
                tardanzas,
                justificadas
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al generar reporte de asistencia.' });
    }
};

exports.obtenerResumenDirector = async (req, res) => {
    const mesesAnio = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const mesSolicitado = req.query.mes?.trim();
    const mesEvaluado = mesesAnio.find(m => m.toLowerCase() === (mesSolicitado || '').toLowerCase()) || mesesAnio[new Date().getMonth()];
    const mesLike = `%${mesEvaluado.toLowerCase()}%`;

    try {
        const [[ingMes]] = await db.query(
            `SELECT IFNULL(SUM(monto), 0) AS total
             FROM pagos
             WHERE YEAR(fecha_pago) = YEAR(CURDATE()) AND MONTH(fecha_pago) = MONTH(CURDATE())`
        );
        const [[ingAnio]] = await db.query(
            `SELECT IFNULL(SUM(monto), 0) AS total
             FROM pagos
             WHERE YEAR(fecha_pago) = YEAR(CURDATE())`
        );
        const [[retiros]] = await db.query(
            "SELECT COUNT(*) AS total FROM matriculas WHERE estado_matricula = 'Retirada'"
        );
        const [porMetodo] = await db.query(
            `SELECT metodo_pago, IFNULL(SUM(monto), 0) AS total, COUNT(*) AS cantidad
             FROM pagos
             GROUP BY metodo_pago
             ORDER BY total DESC`
        );

        const [pendientesRows] = await db.query(
            `SELECT m.id_matricula, e.identidad,
                    CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                    g.nombre_grado, g.seccion,
                    e.encargado_nombre, e.encargado_telefono
             FROM matriculas m
             JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
             JOIN grados g ON m.id_grado = g.id_grado
             WHERE m.estado_matricula = 'Activa'
               AND NOT EXISTS (
                   SELECT 1 FROM pagos p
                   WHERE p.id_matricula = m.id_matricula
                     AND LOWER(p.concepto) LIKE ?
               )
             ORDER BY g.nombre_grado ASC, estudiante ASC`,
            [mesLike]
        );
        const [[totalActivas]] = await db.query(
            "SELECT COUNT(*) AS total FROM matriculas WHERE estado_matricula = 'Activa'"
        );

        const [ocupacionRows] = await db.query(
            `SELECT g.id_grado, g.nombre_grado, g.seccion, g.anio_lectivo, g.cupo_maximo,
                    COUNT(m.id_matricula) AS inscritos
             FROM grados g
             LEFT JOIN matriculas m ON m.id_grado = g.id_grado AND m.estado_matricula = 'Activa'
             GROUP BY g.id_grado, g.nombre_grado, g.seccion, g.anio_lectivo, g.cupo_maximo
             ORDER BY g.anio_lectivo DESC, g.nombre_grado ASC, g.seccion ASC`
        );
        const ocupacion_grados = ocupacionRows.map(g => ({
            ...g,
            inscritos: Number(g.inscritos),
            porcentaje: g.cupo_maximo > 0 ? Math.min(100, Number(((Number(g.inscritos) / Number(g.cupo_maximo)) * 100).toFixed(1))) : 0
        }));

        const [[acadStats]] = await db.query(
            `SELECT COUNT(*) AS total_notas,
                    SUM(CASE WHEN n.promedio_final >= 70 THEN 1 ELSE 0 END) AS aprobados,
                    SUM(CASE WHEN n.promedio_final < 70 THEN 1 ELSE 0 END) AS reprobados
             FROM notas n
             JOIN matriculas m ON n.id_matricula = m.id_matricula
             WHERE m.estado_matricula = 'Activa'`
        );
        const totalNotas = Number(acadStats.total_notas || 0);
        const aprobados = Number(acadStats.aprobados || 0);
        const reprobados = Number(acadStats.reprobados || 0);
        const tasaAprobacion = totalNotas > 0 ? Number(((aprobados / totalNotas) * 100).toFixed(1)) : 0;

        const [riesgoRows] = await db.query(
            `SELECT CONCAT(e.nombres, ' ', e.apellidos) AS estudiante, e.identidad,
                    g.nombre_grado, g.seccion, mat.nombre_materia, n.promedio_final
             FROM notas n
             JOIN matriculas m ON n.id_matricula = m.id_matricula
             JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
             JOIN grados g ON m.id_grado = g.id_grado
             JOIN materias mat ON n.id_materia = mat.id_materia
             WHERE m.estado_matricula = 'Activa' AND n.promedio_final < 70
             ORDER BY n.promedio_final ASC, g.nombre_grado ASC, estudiante ASC
             LIMIT 30`
        );

        const [[asistStats]] = await db.query(
            `SELECT COUNT(*) AS total,
                    SUM(CASE WHEN a.estado = 'Presente' THEN 1 ELSE 0 END) AS presentes,
                    SUM(CASE WHEN a.estado = 'Ausente' THEN 1 ELSE 0 END) AS ausentes,
                    SUM(CASE WHEN a.estado = 'Tardanza' THEN 1 ELSE 0 END) AS tardanzas,
                    SUM(CASE WHEN a.estado = 'Justificada' THEN 1 ELSE 0 END) AS justificadas
             FROM asistencias a
             JOIN matriculas m ON a.id_matricula = m.id_matricula
             WHERE m.estado_matricula = 'Activa'`
        );
        const totalAsist = Number(asistStats.total || 0);
        const presentes = Number(asistStats.presentes || 0);
        const ausentes = Number(asistStats.ausentes || 0);
        const tardanzas = Number(asistStats.tardanzas || 0);
        const justificadas = Number(asistStats.justificadas || 0);
        const porcentajeAsistencia = totalAsist > 0 ? Number((((presentes + tardanzas + justificadas) / totalAsist) * 100).toFixed(1)) : 100;

        const [ausentismoRows] = await db.query(
            `SELECT e.identidad, CONCAT(e.nombres, ' ', e.apellidos) AS estudiante,
                    g.nombre_grado, g.seccion,
                    SUM(CASE WHEN a.estado = 'Ausente' THEN 1 ELSE 0 END) AS faltas,
                    SUM(CASE WHEN a.estado = 'Tardanza' THEN 1 ELSE 0 END) AS tardanzas
             FROM asistencias a
             JOIN matriculas m ON a.id_matricula = m.id_matricula
             JOIN estudiantes e ON m.id_estudiante = e.id_estudiante
             JOIN grados g ON m.id_grado = g.id_grado
             WHERE m.estado_matricula = 'Activa'
             GROUP BY m.id_matricula, e.identidad, e.nombres, e.apellidos, g.nombre_grado, g.seccion
             HAVING (faltas + tardanzas) > 0
             ORDER BY faltas DESC, tardanzas DESC
             LIMIT 15`
        );

        const [alertasAuditoria] = await db.query(
            `SELECT id_auditoria, usuario_nombre, rol, accion, entidad, id_registro, detalle, fecha_hora
             FROM auditoria
             WHERE entidad IN ('pagos', 'usuarios', 'auth') OR accion = 'ELIMINAR'
             ORDER BY id_auditoria DESC
             LIMIT 15`
        );

        const totalActivasNum = Number(totalActivas.total || 0);
        const pendientesNum = pendientesRows.length;

        res.json({
            mes_evaluado: mesEvaluado,
            finanzas: {
                ingresos_mes: Number(Number(ingMes.total || 0).toFixed(2)),
                ingresos_anio: Number(Number(ingAnio.total || 0).toFixed(2)),
                total_retiros: Number(retiros.total || 0),
                por_metodo: porMetodo.map(pm => ({
                    metodo_pago: pm.metodo_pago,
                    total: Number(Number(pm.total || 0).toFixed(2)),
                    cantidad: Number(pm.cantidad || 0)
                }))
            },
            morosidad: {
                al_dia: Math.max(0, totalActivasNum - pendientesNum),
                pendientes: pendientesNum,
                lista_pendientes: pendientesRows
            },
            ocupacion_grados,
            academico: {
                total_notas: totalNotas,
                aprobados,
                reprobados,
                tasa_aprobacion: tasaAprobacion,
                riesgo: riesgoRows
            },
            asistencia: {
                total: totalAsist,
                presentes,
                ausentes,
                tardanzas,
                justificadas,
                porcentaje_asistencia: porcentajeAsistencia,
                ausentismo: ausentismoRows.map(a => ({
                    ...a,
                    faltas: Number(a.faltas || 0),
                    tardanzas: Number(a.tardanzas || 0)
                }))
            },
            alertas_auditoria: alertasAuditoria
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al cargar resumen ejecutivo de Dirección.' });
    }
};
