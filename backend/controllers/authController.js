const db = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { validarUsuario } = require('../utils/validaciones');
const { registrarAuditoria, auditarDesdeReq } = require('../utils/auditoria');

exports.login = async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await db.query(
            `SELECT u.*, r.nombre_rol FROM usuarios u 
             JOIN roles r ON u.id_rol = r.id_rol 
             WHERE u.email = ? AND u.estado = 1`, [email]
        );

        if (rows.length === 0) return res.status(401).json({ error: 'Credenciales inválidas.' });

        const usuario = rows[0];
        const valido = await bcrypt.compare(password, usuario.password_hash);
        if (!valido) return res.status(401).json({ error: 'Credenciales inválidas.' });

        const token = jwt.sign(
            { id: usuario.id_usuario, nombre: usuario.nombre_completo, rol: usuario.nombre_rol },
            process.env.JWT_SECRET,
            { expiresIn: '4h' }
        );

        await registrarAuditoria({
            id_usuario: usuario.id_usuario,
            usuario_nombre: usuario.nombre_completo,
            rol: usuario.nombre_rol,
            accion: 'LOGIN',
            entidad: 'auth',
            id_registro: usuario.id_usuario,
            detalle: `Inicio de sesión (${usuario.email})`
        });

        res.json({
            token,
            usuario: { id: usuario.id_usuario, nombre: usuario.nombre_completo, rol: usuario.nombre_rol }
        });
    } catch (error) {
        res.status(500).json({ error: 'Error en el servidor al iniciar sesión.' });
    }
};

exports.listarUsuarios = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT u.id_usuario, u.nombre_completo, u.email, u.id_rol, r.nombre_rol, u.estado, u.fecha_creacion
             FROM usuarios u
             JOIN roles r ON u.id_rol = r.id_rol
             ORDER BY u.id_usuario DESC`
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al listar usuarios.' });
    }
};

exports.listarDocentes = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT u.id_usuario, u.nombre_completo, u.email
             FROM usuarios u
             JOIN roles r ON u.id_rol = r.id_rol
             WHERE r.nombre_rol = 'Docente' AND u.estado = 1
             ORDER BY u.nombre_completo ASC`
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al listar docentes.' });
    }
};

exports.crearUsuario = async (req, res) => {
    const errorVal = validarUsuario(req.body, true);
    if (errorVal) return res.status(400).json({ error: errorVal });

    const { nombre_completo, email, password, id_rol } = req.body;
    try {
        const hash = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO usuarios (nombre_completo, email, password_hash, id_rol) VALUES (?, ?, ?, ?)',
            [nombre_completo.trim(), email.trim(), hash, id_rol]
        );
        await auditarDesdeReq(req, 'CREAR', 'usuarios', result.insertId, `Usuario ${email.trim()}`);
        res.status(201).json({ mensaje: 'Usuario registrado correctamente.' });
    } catch (error) {
        res.status(400).json({ error: 'El correo ya está registrado o datos inválidos.' });
    }
};

exports.actualizarUsuario = async (req, res) => {
    const { id } = req.params;
    const errorVal = validarUsuario(req.body, false);
    if (errorVal) return res.status(400).json({ error: errorVal });

    const { nombre_completo, email, password, id_rol, estado } = req.body;
    try {
        const estadoVal = estado !== undefined ? Number(estado) : 1;
        if (password) {
            const hash = await bcrypt.hash(password, 10);
            await db.query(
                'UPDATE usuarios SET nombre_completo = ?, email = ?, password_hash = ?, id_rol = ?, estado = ? WHERE id_usuario = ?',
                [nombre_completo.trim(), email.trim(), hash, id_rol, estadoVal, id]
            );
        } else {
            await db.query(
                'UPDATE usuarios SET nombre_completo = ?, email = ?, id_rol = ?, estado = ? WHERE id_usuario = ?',
                [nombre_completo.trim(), email.trim(), id_rol, estadoVal, id]
            );
        }
        await auditarDesdeReq(req, 'ACTUALIZAR', 'usuarios', Number(id), `Usuario ${email.trim()} (estado ${estadoVal})`);
        res.json({ mensaje: 'Usuario actualizado correctamente.' });
    } catch (error) {
        res.status(400).json({ error: 'No se pudo actualizar el usuario. Verifique el correo.' });
    }
};

exports.eliminarUsuario = async (req, res) => {
    const { id } = req.params;
    if (Number(id) === req.usuario.id) {
        return res.status(400).json({ error: 'No puede desactivar su propio usuario en sesión.' });
    }
    try {
        await db.query('UPDATE usuarios SET estado = 0 WHERE id_usuario = ?', [id]);
        await auditarDesdeReq(req, 'ELIMINAR', 'usuarios', Number(id), 'Usuario desactivado');
        res.json({ mensaje: 'Usuario desactivado correctamente.' });
    } catch (error) {
        res.status(500).json({ error: 'Error al desactivar el usuario.' });
    }
};

exports.cambiarPassword = async (req, res) => {
    const { password_actual, password_nueva } = req.body;
    if (!password_actual || !password_nueva || String(password_nueva).trim().length < 6) {
        return res.status(400).json({ error: 'La contraseña actual y la nueva (mínimo 6 caracteres) son obligatorias.' });
    }

    try {
        const [rows] = await db.query('SELECT id_usuario, password_hash FROM usuarios WHERE id_usuario = ? AND estado = 1', [req.usuario.id]);
        if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado.' });

        const coincide = await bcrypt.compare(password_actual, rows[0].password_hash);
        if (!coincide) return res.status(401).json({ error: 'La contraseña actual es incorrecta.' });

        const nuevoHash = await bcrypt.hash(String(password_nueva), 10);
        await db.query('UPDATE usuarios SET password_hash = ? WHERE id_usuario = ?', [nuevoHash, req.usuario.id]);
        await auditarDesdeReq(req, 'ACTUALIZAR', 'auth', req.usuario.id, 'Cambio de contraseña propio');
        res.json({ mensaje: 'Contraseña actualizada correctamente.' });
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar la contraseña.' });
    }
};
