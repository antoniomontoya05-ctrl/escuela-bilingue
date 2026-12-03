const express = require('express');
const router = express.Router();
const { verificarToken, permitirRol } = require('../middlewares/authMiddleware');
const auth = require('../controllers/authController');
const sec = require('../controllers/secretariaController');
const doc = require('../controllers/docenteController');
const rep = require('../controllers/reporteController');

router.post('/login', auth.login);

router.get('/dashboard', verificarToken, rep.obtenerDashboard);
router.get('/grados', verificarToken, sec.listarGrados);

router.post('/usuarios', verificarToken, permitirRol('Secretaria'), auth.crearUsuario);
router.get('/estudiantes', verificarToken, permitirRol('Secretaria'), sec.listarEstudiantes);
router.post('/estudiantes', verificarToken, permitirRol('Secretaria'), sec.crearEstudiante);
router.delete('/estudiantes/:id', verificarToken, permitirRol('Secretaria'), sec.eliminarEstudiante);
router.get('/matriculas', verificarToken, permitirRol('Secretaria'), sec.listarMatriculas);
router.post('/matriculas', verificarToken, permitirRol('Secretaria'), sec.matricularEstudiante);
router.get('/pagos', verificarToken, permitirRol('Secretaria'), sec.listarPagos);
router.post('/pagos', verificarToken, permitirRol('Secretaria'), sec.registrarPago);

router.get('/docente/lista/:id_grado', verificarToken, permitirRol('Docente'), doc.listaPorGrado);
router.get('/docente/notas/:id_grado', verificarToken, permitirRol('Docente'), doc.obtenerNotasPorGrado);
router.put('/docente/notas/:id_nota', verificarToken, permitirRol('Docente'), doc.guardarNotas);

module.exports = router;
