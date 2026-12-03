const db = require('../config/db');

exports.obtenerDashboard = async (req, res) => {
    const [[estudiantes]] = await db.query('SELECT COUNT(*) AS total FROM estudiantes WHERE estado = 1');
    const [[matriculas]] = await db.query('SELECT COUNT(*) AS total FROM matriculas WHERE estado_matricula = "Activa"');
    const [[ingresos]] = await db.query('SELECT IFNULL(SUM(monto), 0) AS total FROM pagos');
    const [[promedioGeneral]] = await db.query('SELECT IFNULL(ROUND(AVG(promedio_final), 2), 0) AS promedio FROM notas');

    res.json({
        total_estudiantes: estudiantes.total,
        matriculas_activas: matriculas.total,
        ingresos_totales: ingresos.total,
        promedio_academico: promedioGeneral.promedio
    });
};
