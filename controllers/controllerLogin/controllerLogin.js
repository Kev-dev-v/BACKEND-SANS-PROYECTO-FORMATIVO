const pool = require('../../config/db');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const { encrypt, decrypt } = require('../../routes/usuarios/utils/encryption');

//token
const jwt = require('jsonwebtoken');
const JWT_SECRET = 'clave-secreta-sans'; // ⚠️ Luego cámbiala por una más segura y ponla en variables de entorno

// Iniciar sesión
const login = async (req, res) => {
  const { email, password } = req.body;
  console.log("Datos recibidos en login:", req.body);

  try {
    const [rows] = await pool.query('SELECT * FROM usuarios WHERE correo = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Correo no registrado' });
    }

    const usuario = rows[0];

    // Intenta desencriptar la contraseña
    let decryptedPassword;
    try {
      decryptedPassword = decrypt(usuario.contrasena);
    } catch (err) {
      return res.status(500).json({ success: false, message: 'Error al desencriptar la contraseña almacenada' });
    }

    if (password !== decryptedPassword) {
      return res.status(401).json({ success: false, message: 'Contraseña incorrecta' });
    }

    const token = jwt.sign(
      {
        id: usuario.id,
        rol: usuario.rol,
        correo: usuario.correo
      },
      JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      token,
      usuario: {
        id: usuario.id,
        correo: usuario.correo,
        rol: usuario.rol,
        nombres: usuario.nombres,
        apellidos: usuario.apellidos,
        foto_perfil: usuario.foto_perfil,
      }
    });


  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};


// Solicitar recuperación de contraseña
const solicitarRecuperacion = async (req, res) => {
  const { email } = req.body;

  try {
    const [rows] = await pool.query('SELECT * FROM usuarios WHERE correo = ?', [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Correo no registrado' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiracion = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

    await pool.query(`
      UPDATE usuarios
      SET token_recuperacion = ?, token_expiracion = ?
      WHERE correo = ?
    `, [token, expiracion, email]);

    const resetLink = `http://localhost:5173/restablecer-contrasena/${token}`;

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'recuperacioncontrasenasans@gmail.com',
        pass: 'czmaqxugzutinffa'
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    const mailOptions = {
      from: 'SANS Recuperación <recuperacioncontraseñasans@gmail.com>',
      to: email,
      subject: 'Recuperación de contraseña - SANS',
      html: `
        <p>Hola,</p>
        <p>Haz clic en el siguiente enlace para restablecer tu contraseña:</p>
        <p><a href="${resetLink}">${resetLink}</a></p>
        <p>Este enlace expirará en 1 hora.</p>
        <br/>
        <p>Si no solicitaste este correo, puedes ignorarlo.</p>
        <p style="font-size: 12px; color: #888;">SANS - Sistema de Administración de Formación</p>
      `
    };

    await transporter.sendMail(mailOptions);

    res.json({ success: true, message: 'Correo de recuperación enviado correctamente' });

  } catch (error) {
    console.error('Error al enviar correo:', error);
    res.status(500).json({ message: 'Error al enviar correo' });
  }
};


// Restablecer contraseña
const restablecerContrasena = async (req, res) => {
  const { token } = req.params;
  const { nuevaContrasena } = req.body;

  try {
    const [rows] = await pool.query(`
      SELECT * FROM usuarios 
      WHERE token_recuperacion = ? AND token_expiracion > NOW()
    `, [token]);

    if (rows.length === 0) {
      return res.status(400).json({ message: 'Token inválido o expirado' });
    }

    const encryptedPassword = encrypt(nuevaContrasena);

    await pool.query(`
      UPDATE usuarios 
      SET contrasena = ?, token_recuperacion = NULL, token_expiracion = NULL 
      WHERE id = ?
    `, [encryptedPassword, rows[0].id]);

    res.json({ success: true, message: 'Contraseña actualizada exitosamente' });
  } catch (error) {
    console.error('Error al restablecer la contraseña:', error);
    res.status(500).json({ message: 'Error al restablecer la contraseña' });
  }
};

module.exports = { login, solicitarRecuperacion, restablecerContrasena };
