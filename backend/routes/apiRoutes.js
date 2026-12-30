const express = require('express');
const router = express.Router();
const { verificarToken, permitirRol } = require('../middlewares/authMiddleware');
const auth = require('../controllers/authController');
const sec = require('../controllers/secretariaController');
const doc = require('../controllers/docenteController');
const rep = require('../controllers/reporteController');

router.post('/login', auth.login);
router.put('/perfil/password', verificarToken, auth.cambiarPassword);

router.get('/dashboard', verificarToken, rep.obtenerDashboard);
router.get('/director/resumen', verificarToken, permitirRol('Director'), rep.obtenerResumenDirector);
router.get('/auditoria', verificarToken, permitirRol('Secretaria', 'Director'), rep.listarAuditoria);
router.get('/reportes/matriculas', verificarToken, permitirRol('Secretaria', 'Director'), rep.reporteMatriculas);
router.get('/reportes/pagos', verificarToken, permitirRol('Secretaria', 'Director'), rep.reportePagos);
router.get('/reportes/notas', verificarToken, permitirRol('Secretaria', 'Docente', 'Director'), rep.reporteNotas);
router.get('/reportes/asistencia', verificarToken, permitirRol('Secretaria', 'Docente', 'Director'), rep.reporteAsistencia);
router.get('/grados', verificarToken, sec.listarGrados);

router.get('/usuarios', verificarToken, permitirRol('Secretaria'), auth.listarUsuarios);
router.get('/docentes', verificarToken, permitirRol('Secretaria'), auth.listarDocentes);
router.post('/usuarios', verificarToken, permitirRol('Secretaria'), auth.crearUsuario);
router.put('/usuarios/:id', verificarToken, permitirRol('Secretaria'), auth.actualizarUsuario);
router.delete('/usuarios/:id', verificarToken, permitirRol('Secretaria'), auth.eliminarUsuario);

router.get('/estudiantes', verificarToken, permitirRol('Secretaria'), sec.listarEstudiantes);
router.post('/estudiantes', verificarToken, permitirRol('Secretaria'), sec.crearEstudiante);
router.post('/estudiantes/importar', verificarToken, permitirRol('Secretaria'), sec.importarEstudiantes);
router.put('/estudiantes/:id', verificarToken, permitirRol('Secretaria'), sec.actualizarEstudiante);
router.delete('/estudiantes/:id', verificarToken, permitirRol('Secretaria'), sec.eliminarEstudiante);

router.get('/matriculas', verificarToken, permitirRol('Secretaria'), sec.listarMatriculas);
router.post('/matriculas', verificarToken, permitirRol('Secretaria'), sec.matricularEstudiante);
router.put('/matriculas/:id', verificarToken, permitirRol('Secretaria'), sec.actualizarMatricula);
router.delete('/matriculas/:id', verificarToken, permitirRol('Secretaria'), sec.eliminarMatricula);

router.get('/pagos', verificarToken, permitirRol('Secretaria'), sec.listarPagos);
router.get('/pagos/estado-cuenta/:id_matricula', verificarToken, permitirRol('Secretaria'), sec.estadoCuentaMatricula);
router.post('/pagos', verificarToken, permitirRol('Secretaria'), sec.registrarPago);
router.put('/pagos/:id', verificarToken, permitirRol('Secretaria'), sec.actualizarPago);
router.delete('/pagos/:id', verificarToken, permitirRol('Secretaria'), sec.eliminarPago);

router.post('/grados', verificarToken, permitirRol('Secretaria'), sec.crearGrado);
router.post('/grados/promover', verificarToken, permitirRol('Secretaria'), sec.promoverGrado);
router.put('/grados/:id', verificarToken, permitirRol('Secretaria'), sec.actualizarGrado);
router.delete('/grados/:id', verificarToken, permitirRol('Secretaria'), sec.eliminarGrado);

router.get('/materias', verificarToken, permitirRol('Secretaria'), sec.listarMaterias);
router.post('/materias', verificarToken, permitirRol('Secretaria'), sec.crearMateria);
router.put('/materias/:id', verificarToken, permitirRol('Secretaria'), sec.actualizarMateria);
router.delete('/materias/:id', verificarToken, permitirRol('Secretaria'), sec.eliminarMateria);

router.get('/docente/lista/:id_grado', verificarToken, permitirRol('Docente'), doc.listaPorGrado);
router.get('/docente/notas/:id_grado', verificarToken, permitirRol('Docente'), doc.obtenerNotasPorGrado);
router.put('/docente/notas/:id_nota', verificarToken, permitirRol('Docente'), doc.guardarNotas);
router.get('/docente/asistencia/:id_grado', verificarToken, permitirRol('Docente'), doc.obtenerAsistenciaPorGrado);
router.post('/docente/asistencia/:id_grado', verificarToken, permitirRol('Docente'), doc.guardarAsistenciaPorGrado);

module.exports = router;
