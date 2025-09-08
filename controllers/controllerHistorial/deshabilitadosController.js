const pool = require("../../config/db");

// ✅ Obtener todos los elementos deshabilitados
const obtenerDeshabilitados = async (req, res) => {
  try {
    // PROGRAMAS
    const [programas] = await pool.query(
      `SELECT 
         id,
         COALESCE(nombre_programa, '') AS nombre,
         'Programa' AS tipo,
         fecha_inicio AS fecha
       FROM programa_formacion 
       WHERE estado = 'deshabilitado'`
    );

    // FICHAS (ajustado: estado correcto -> deshabilitada)
    const [fichasRaw] = await pool.query(
      `SELECT 
     id,
     CAST(numero_ficha AS CHAR) AS nombre,
     'Ficha' AS tipo,
     fecha_inicio AS fecha
   FROM fichas_formacion
   WHERE estado = 'deshabilitada'`
    );

    // USUARIOS
    const [usuariosRaw] = await pool.query(
      `SELECT 
         id,
         CONCAT(COALESCE(nombres, ''), ' ', COALESCE(apellidos, '')) AS nombre,
         'Usuario' AS tipo,
         token_expiracion AS fecha
       FROM usuarios 
       WHERE estado = 'deshabilitado'`
    );

    const todos = [...programas, ...fichasRaw, ...usuariosRaw];
    res.json(todos);
  } catch (error) {
    console.error("Error al obtener elementos deshabilitados:", error);
    res.status(500).json({
      success: false,
      message: "Error al obtener elementos deshabilitados",
      error: error.message
    });
  }
};

// ✅ Rehabilitar elemento con estado
const rehabilitarElemento = async (req, res) => {
  const { tipo, nombre } = req.body;

  if (!tipo || !nombre) {
    return res.status(400).json({
      success: false,
      message: "Faltan parámetros requeridos (tipo o nombre)"
    });
  }

  try {
    let query = "";
    let values = [];

    if (tipo === "Programa") {
      query = "UPDATE programa_formacion SET estado = 'habilitado' WHERE nombre_programa = ?";
      values = [nombre];
    } else if (tipo === "Ficha") {
      // Cuando se rehabilita la ficha, vuelve a "en etapa lectiva"
      query = "UPDATE fichas_formacion SET estado = 'en etapa lectiva' WHERE numero_ficha = ?";
      values = [nombre];
    } else if (tipo === "Usuario") {
      query = "UPDATE usuarios SET estado = 'activo' WHERE CONCAT(nombres, ' ', apellidos) = ?";
      values = [nombre];
    } else {
      return res.status(400).json({
        success: false,
        message: "Tipo no válido"
      });
    }

    const [result] = await pool.query(query, values);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "No se encontró el elemento para rehabilitar"
      });
    }

    // ✅ Lista actualizada (ajustada: estado correcto en fichas)
    const [programas] = await pool.query(
      "SELECT nombre_programa AS nombre, 'Programa' AS tipo FROM programa_formacion WHERE estado = 'deshabilitado'"
    );

    const [fichas] = await pool.query(
      "SELECT numero_ficha AS nombre, 'Ficha' AS tipo FROM fichas_formacion WHERE estado = 'deshabilitada'"
    );

    const [usuarios] = await pool.query(
      "SELECT CONCAT(nombres, ' ', apellidos) AS nombre, 'Usuario' AS tipo FROM usuarios WHERE estado = 'deshabilitado'"
    );

    const todos = [...programas, ...fichas, ...usuarios];

    res.json({
      success: true,
      message: `${tipo} rehabilitado correctamente`,
      data: todos
    });
  } catch (error) {
    console.error("Error al rehabilitar elemento:", error);
    res.status(500).json({
      success: false,
      message: "Error al rehabilitar el elemento",
      error: error.message
    });
  }
};

module.exports = {
  obtenerDeshabilitados,
  rehabilitarElemento,
};
