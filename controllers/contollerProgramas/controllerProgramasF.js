const multer = require("multer");
const pool = require("../../config/db");

const storage = multer.memoryStorage();
const upload = multer({ storage });
const subirArchivo = upload.single("archivo");

// Crear nuevo programa con archivo
const crearPrograma = async (req, res) => {
  const { nombre, nivel, codigo, fechaInicio, fechaFin, horas } = req.body;
  const archivo = req.file;

  if (!archivo) {
    return res.status(400).json({ message: "Archivo requerido" });
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO programa_formacion 
   (nombre_programa, nivel_programa, codigo_programa, horas, fecha_inicio, fecha_finalizacion, archivo_competencias, estado)
   VALUES (?, ?, ?, ?, ?, ?, ?, 'habilitado')`,
      [nombre, nivel, codigo, horas, fechaInicio, fechaFin, archivo.buffer]
    );

    res.status(201).json({
      id: result.insertId,
      nombre_programa: nombre,
      nivel_programa: nivel,
      codigo_programa: codigo,
      fecha_inicio: fechaInicio,
      fecha_finalizacion: fechaFin,
      horas,
    });
  } catch (error) {
    console.error("Error al guardar:", error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: "El código del programa ya existe." });
    }
    res.status(500).json({ message: "Error al guardar el programa" });
  }
};

// Obtener todos los programas activos
const obtenerProgramas = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT 
    id, 
    nombre_programa AS nombre,
    nivel_programa AS nivel,
    codigo_programa AS codigo,
    fecha_inicio AS fechaInicio,
    fecha_finalizacion AS fechaFin,
    horas
  FROM programa_formacion
  WHERE estado = 'habilitado'`
    );

    res.json(rows);
  } catch (error) {
    console.error("Error al obtener programas:", error);
    res.status(500).json({ message: "Error al obtener programas" });
  }
};

// Descargar archivo de competencias
const descargarArchivo = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT archivo_competencias FROM programa_formacion WHERE id = ?`,
      [req.params.id]
    );

    if (!rows.length) {
      return res.status(404).send("Archivo no encontrado");
    }

    res.setHeader("Content-Disposition", "attachment; filename=archivo.xlsx");
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(rows[0].archivo_competencias);
  } catch (error) {
    console.error("Error al obtener archivo:", error);
    res.status(500).json({ message: "Error al obtener archivo" });
  }
};

// Deshabilitar un programa
const deshabilitarPrograma = async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await pool.execute(
      `UPDATE programa_formacion SET estado = 'deshabilitado' WHERE id = ?`,
      [id]
    );


    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Programa no encontrado" });
    }

    res.json({ message: "Programa deshabilitado correctamente" });
  } catch (error) {
    console.error("Error al deshabilitar programa:", error);
    res.status(500).json({ message: "Error al deshabilitar programa" });
  }
};

// Editar solo el archivo
const editarArchivoPrograma = async (req, res) => {
  const { id } = req.params;
  const archivo = req.file;

  if (!archivo) {
    return res.status(400).json({ message: "Archivo requerido" });
  }

  try {
    const [result] = await pool.execute(
      `UPDATE programa_formacion SET archivo_competencias = ? WHERE id = ?`,
      [archivo.buffer, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Programa no encontrado" });
    }

    res.json({ message: "Archivo actualizado correctamente" });
  } catch (error) {
    console.error("Error al actualizar archivo:", error);
    res.status(500).json({ message: "Error al actualizar archivo" });
  }
};

// Editar todo el programa
const editarProgramaCompleto = async (req, res) => {
  const { id } = req.params;
  const { nombre, nivel, codigo, fechaInicio, fechaFin, horas } = req.body;
  const archivo = req.file ?? null;

  try {
    let query = `
      UPDATE programa_formacion
      SET nombre_programa = ?, nivel_programa = ?, codigo_programa = ?,
          fecha_inicio = ?, fecha_finalizacion = ?, horas = ?
    `;

    const valores = [nombre, nivel, codigo, fechaInicio, fechaFin, horas];

    if (archivo) {
      query += `, archivo_competencias = ?`;
      valores.push(archivo.buffer);
    }

    query += ` WHERE id = ?`;
    valores.push(id);

    const [result] = await pool.execute(query, valores);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Programa no encontrado" });
    }

    res.json({ message: "Programa actualizado correctamente" });
  } catch (error) {
    console.error("Error al actualizar programa:", error);
    res.status(500).json({ message: "Error al actualizar el programa" });
  }
};

module.exports = {
  subirArchivo,
  crearPrograma,
  obtenerProgramas,
  descargarArchivo,
  deshabilitarPrograma,
  editarArchivoPrograma,
  editarProgramaCompleto,
};