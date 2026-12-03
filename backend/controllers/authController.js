const db = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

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

        res.json({
            token,
            usuario: { id: usuario.id_usuario, nombre: usuario.nombre_completo, rol: usuario.nombre_rol }
        });
    } catch (error) {
        res.status(500).json({ error: 'Error en el servidor al iniciar sesión.' });
    }
};

exports.crearUsuario = async (req, res) => {
    const { nombre_completo, email, password, id_rol } = req.body;
    if (!nombre_completo || !email || !password || !id_rol) {
        return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    }
    try {
        const hash = await bcrypt.hash(password, 10);
        await db.query(
            'INSERT INTO usuarios (nombre_completo, email, password_hash, id_rol) VALUES (?, ?, ?, ?)',
            [nombre_completo, email, hash, id_rol]
        );
        res.status(201).json({ mensaje: 'Usuario registrado correctamente.' });
    } catch (error) {
        res.status(400).json({ error: 'El correo ya está registrado o datos inválidos.' });
    }
};
