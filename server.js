// server.js
require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { pool, testConnection } = require('./src/config/db');
const errorHandler = require('./src/middlewares/errorHandler');

const usuariosRoutes = require('./src/routes/usuariosRoutes');
const postsRoutes = require('./src/routes/postsRoutes');
const comentariosRoutes = require('./src/routes/comentariosRoutes');
const categoriasRoutes = require('./src/routes/categoriasRoutes');
const notificacionesRoutes = require('./src/routes/notificacionesRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares globales
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ruta de salud
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', mensaje: 'ForoCDS API funcionando correctamente' });
});

// Rutas de la API
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/comentarios', comentariosRoutes);
app.use('/api/categorias', categoriasRoutes);
app.use('/api/notificaciones', notificacionesRoutes);

// Ruta para procesar el login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Debes ingresar correo y contraseña.' });
  }

  try {
    const [filas] = await pool.query(
      'SELECT id, nombre, email, password_hash, rol, cargo FROM usuarios WHERE email = ?',
      [email]
    );

    if (filas.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const usuario = filas[0];
    const coincide = await bcrypt.compare(password, usuario.password_hash);

    if (!coincide) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const token = jwt.sign({ id: usuario.id }, process.env.JWT_SECRET, { expiresIn: '8h' });

    return res.json({
      mensaje: `Sesión iniciada correctamente como ${usuario.email}`,
      token,
      usuarioId: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      cargo: usuario.cargo,
    });
  } catch (error) {
    console.error('Error en la base de datos:', error);
    return res.status(500).json({ error: 'Error del servidor al procesar el login.' });
  }
});

// Middleware de manejo de errores
app.use(errorHandler);

// Arrancar el servidor en local; en Vercel se exporta la app
if (require.main === module) {
  testConnection().then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
    });
  });
}

module.exports = app;