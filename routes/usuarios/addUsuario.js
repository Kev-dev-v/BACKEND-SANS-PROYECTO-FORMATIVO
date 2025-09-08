const express = require('express');
const router = express.Router();
const db = require('../../config/db');
const multer = require('multer');
const path = require('path');
const { encrypt } = require('./utils/encryption'); // arriba del archivo
const generarAvatarIniciales = require('./utils/avatarGenerator');
const fs = require('fs');
const { decrypt } = require('./utils/encryption');
const nodemailer = require('nodemailer');

router.get('/usuarios/verificar', async (req, res) => {
  const { correo, telefono, id } = req.query;

  if (!correo && !telefono) {
    return res.status(400).json({ error: 'Falta correo o teléfono' });
  }

  try {
    let query = 'SELECT id FROM usuarios WHERE ';
    const params = [];

    if (correo) {
      query += 'correo = ?';
      params.push(correo);
    }

    if (telefono) {
      if (correo) query += ' OR ';
      query += 'telefono = ?';
      params.push(telefono);
    }

    const [resultados] = await db.query(query, params);

    const hayDuplicado = resultados.some(usuario => usuario.id !== parseInt(id));

    res.json({ duplicado: hayDuplicado });
  } catch (err) {
    console.error('Error en verificación de duplicado:', err);
    res.status(500).json({ error: 'Error interno al verificar duplicado' });
  }
});

// Configuración del almacenamiento
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../../uploads/perfiles');
    // Crear la carpeta si no existe
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

const upload = multer({ storage });

router.post('/usuarios', upload.single('fotoPerfil'), async (req, res) => {
  const {
    nombres,
    apellidos,
    tipoDocumento,
    numeroDocumento,
    correo,
    contrasena,
    telefono,
    tipo_instructor,
    rol,
  } = req.body;

  let fotoPerfil;

  try {
    // Verificar si ya existe
    const [usuariosExistentes] = await db.query(
      'SELECT * FROM usuarios WHERE correo = ? OR numero_documento = ?',
      [correo, numeroDocumento]
    );

    if (usuariosExistentes.length > 0) {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo o documento' });
    }

    // Foto perfil
    if (req.file) {
      fotoPerfil = req.file.filename;
    } else {
      const rutaDestino = path.join(__dirname, '../../uploads/perfiles');
      if (!fs.existsSync(rutaDestino)) {
        fs.mkdirSync(rutaDestino, { recursive: true });
      }
      fotoPerfil = generarAvatarIniciales(nombres, apellidos, rutaDestino);
    }

    // Encriptar contraseña
    const contrasenaEncriptada = encrypt(contrasena);

    // Insertar usuario
    const [result] = await db.query(
      `INSERT INTO usuarios 
        (nombres, apellidos, tipo_documento, numero_documento, correo, contrasena, telefono, rol, tipo_instructor, foto_perfil) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nombres,
        apellidos,
        tipoDocumento,
        numeroDocumento,
        correo,
        contrasenaEncriptada,
        telefono,
        rol.charAt(0).toUpperCase() + rol.slice(1).toLowerCase(),
        tipo_instructor,
        fotoPerfil
      ]
    );

    // 🚀 Enviar correo con la contraseña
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
      from: 'SANS - Registro <recuperacioncontrasenasans@gmail.com>',
      to: correo,
      subject: 'Registro en el sistema SANS',
      html: `
        <p>Hola <strong>${nombres} ${apellidos}</strong>,</p>
        <p>Tu cuenta ha sido creada exitosamente en el sistema SANS.</p>
        <p><strong>Correo:</strong> ${correo}</p>
        <p><strong>Contraseña:</strong> ${contrasena}</p>
        <p>Te recomendamos cambiar esta contraseña después de iniciar sesión.</p>
        <br/>
        <p>Gracias por registrarte.</p>
        <p style="font-size: 12px; color: #888;">SANS - Sistema de Administración de Formación</p>
      `
    };

    await transporter.sendMail(mailOptions);

    res.status(201).json({ message: 'Usuario creado y correo enviado con éxito', id: result.insertId });

  } catch (err) {
    console.error('Error al crear usuario:', err);
    res.status(500).json({ error: 'Error al crear usuario' });
  }
});





// Obtener un usuario por ID
router.get('/usuarios/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query('SELECT * FROM usuarios WHERE id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const usuario = rows[0];

    // Intenta desencriptar la contraseña
    try {
      usuario.contrasena = decrypt(usuario.contrasena);
    } catch (err) {
      console.error('Error al desencriptar contraseña:', err);
      return res.status(500).json({ error: 'Error al desencriptar contraseña' });
    }

    res.json(usuario);
  } catch (err) {
    console.error('Error al obtener usuario:', err); // 👈 imprime en consola
    res.status(500).json({ error: "Error al obtener usuario", detalle: err.message });
  }
});


// Actualizar un usuario
router.put('/usuarios/:id', upload.single("fotoPerfil"), async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Obtener los datos actuales del usuario
    const [usuarios] = await db.query('SELECT * FROM usuarios WHERE id = ?', [id]);
    if (usuarios.length === 0) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }
    const usuarioActual = usuarios[0];

    // 2. Tomar datos del body o mantener los actuales si vienen vacíos o nulos
    const {
      nombres,
      apellidos,
      tipo_documento,
      numero_documento,
      correo,
      contrasena,
      telefono,
      rol,
      tipo_instructor
    } = req.body;


    

    // ⚠️ Verifica si se envió una nueva contraseña, si sí, la encripta, si no, usa la anterior
    const contrasenaEncriptada = contrasena
      ? encrypt(contrasena.trim())
      : usuarioActual.contrasena;

    const datosActualizados = {
      nombres: nombres?.trim() || usuarioActual.nombres,
      apellidos: apellidos?.trim() || usuarioActual.apellidos,
      tipo_documento: tipo_documento?.trim() || usuarioActual.tipo_documento,
      numero_documento: numero_documento?.trim() || usuarioActual.numero_documento,
      correo: correo?.trim() || usuarioActual.correo,
      contrasena: contrasenaEncriptada,
      telefono: telefono?.trim() || usuarioActual.telefono,
      tipo_instructor: tipo_instructor?.trim() || usuarioActual.tipo_instructor,
      rol: rol
        ? rol.trim().charAt(0).toUpperCase() + rol.trim().slice(1).toLowerCase()
        : usuarioActual.rol
    };
    // 3. Si viene una nueva foto de perfil, actualiza también ese campo
    if (req.file) {
      datosActualizados.foto_perfil = req.file.filename;
    }
    // 3. Ejecutar el update con los datos combinados
    const [result] = await db.query(
    `UPDATE usuarios SET nombres = ?, apellidos = ?, tipo_documento = ?, 
    numero_documento = ?, correo = ?, contrasena = ?, telefono = ?, rol = ?, tipo_instructor = ?, foto_perfil = ?
    WHERE id = ?`,
      [
        datosActualizados.nombres,
        datosActualizados.apellidos,
        datosActualizados.tipo_documento,
        datosActualizados.numero_documento,
        datosActualizados.correo,
        datosActualizados.contrasena,
        datosActualizados.telefono,
        datosActualizados.rol,
        datosActualizados.tipo_instructor,
        datosActualizados.foto_perfil || usuarioActual.foto_perfil, // mantener la anterior si no cambia
        id
      ]
    );


    res.json({ message: "Usuario actualizado con éxito" });
  } catch (err) {
    console.error("Error al actualizar usuario:", err);
    res.status(500).json({ error: "Error al actualizar usuario" });
  }
});

router.get('/roles', async (req, res) => {
  try {
    
    const [rows] = await db.query(`SHOW COLUMNS FROM usuarios LIKE 'rol'`);
    const enumStr = rows[0].Type; // ejemplo: "enum('admin','usuario','instructor')"
    const roles = enumStr.match(/'([^']+)'/g).map(role => role.replace(/'/g, ''));
    res.json(roles);
  } catch (error) {
    console.error('Error obteniendo roles:', error);
    res.status(500).json({ error: 'Error obteniendo roles' });
  }
});
router.get('/tipos-documento', async (req, res) => {
  try {
    const [rows] = await db.query(`SHOW COLUMNS FROM usuarios LIKE 'tipo_documento'`);
    const enumStr = rows[0].Type; // ejemplo: "enum('CC','CE')"
    const tiposDocumento = enumStr.match(/'([^']+)'/g).map(val => val.replace(/'/g, ''));
    res.json(tiposDocumento);
  } catch (error) {
    console.error('Error obteniendo tipos de documento:', error);
    res.status(500).json({ error: 'Error obteniendo tipos de documento' });
  }
});


// Cambiar estado de usuario (activar / desactivar)
router.patch('/usuarios/:id/estado', async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;

  if (!['activo', 'deshabilitado'].includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }

  try {
    const [result] = await db.query('UPDATE usuarios SET estado = ? WHERE id = ?', [estado, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    res.json({ message: `Usuario ${estado} con éxito` });
  } catch (error) {
    console.error('Error cambiando estado:', error);
    res.status(500).json({ error: 'Error cambiando estado' });
  }
});

router.get('/usuarios', async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM usuarios WHERE estado = 'activo'");
    res.json(rows);
  } catch (err) {
    console.error('Error al obtener usuarios:', err);
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
});
router.put("/usuarios/:id/contrasena", async (req, res) => {
  try {
    const { nuevaContrasena } = req.body;
    const id = req.params.id;

    if (!nuevaContrasena || !/^\d+$/.test(nuevaContrasena)) {
      return res.status(400).json({ mensaje: "Contraseña inválida" });
    }

    const contrasenaEncriptada = encrypt(nuevaContrasena); // ✅ Usa tu sistema de encriptación

    await db.query(
      "UPDATE usuarios SET contrasena = ? WHERE id = ?",
      [contrasenaEncriptada, id]
    );

    res.json({ mensaje: "Contraseña actualizada con éxito" });
  } catch (error) {
    console.error("Error al actualizar contraseña:", error);
    res.status(500).json({ error: "Error del servidor" });
  }
});



module.exports = router;