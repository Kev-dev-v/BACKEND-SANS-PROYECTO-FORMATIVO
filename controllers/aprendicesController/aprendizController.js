const db = require('../../config/db');

// Obtener aprendiz con sus competencias y resultados
// Obtener aprendiz con sus competencias, resultados y programa
const obtenerAprendizPorId = async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Obtener los datos del aprendiz con programa
    const [aprendizRows] = await db.execute(`
      SELECT a.*, 
             pf.nombre_programa AS nombre_programa,
             pf.nivel_programa
      FROM aprendices a
      LEFT JOIN fichas_formacion f ON a.ficha_id = f.id
      LEFT JOIN programa_formacion pf ON f.programa_formacion_id = pf.id
      WHERE a.id = ?
    `, [id]);

    if (aprendizRows.length === 0) {
      return res.status(404).json({ error: 'Aprendiz no encontrado' });
    }

    const aprendiz = aprendizRows[0];

    // 2. Obtener todos los resultados con competencias para ese aprendiz
    const [resultados] = await db.execute(`
      SELECT 
        competencia,
        resultado,
        juicio_evaluacion,
        funcionario
      FROM resultados_aprendizaje
      WHERE aprendiz_id = ?
    `, [id]);

    // 3. Agrupar por competencia
    const competenciasMap = new Map();

    for (const row of resultados) {
      if (!competenciasMap.has(row.competencia)) {
        competenciasMap.set(row.competencia, {
          nombre: row.competencia,
          funcionario: row.funcionario,
          resultados: []
        });
      }

      competenciasMap.get(row.competencia).resultados.push({
        descripcion: row.resultado,
        estado: row.juicio_evaluacion
      });
    }

    // 4. Añadir las competencias al aprendiz
    aprendiz.competencias = Array.from(competenciasMap.values());

    // 5. Añadir el programa como objeto (opcional, más limpio)
    aprendiz.programa_formacion = {
      nombre: aprendiz.nombre_programa,
      nivel_formacion: aprendiz.nivel_programa
    };

    // Eliminar los campos repetidos del aprendiz directamente
    delete aprendiz.nombre_programa;
    delete aprendiz.nivel_programa;

    res.json(aprendiz);

  } catch (error) {
    console.error('Error al obtener aprendiz por ID:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};




// Crear una observación
const crearObservacionAprendiz = async (req, res) => {
  const { aprendiz_id, texto_observacion, usuario_id } = req.body;

  console.log("Usuario ID obtenido del localStorage:", usuario_id);


  // Validación
  if (!aprendiz_id || !texto_observacion || !usuario_id) {
    return res.status(400).json({ mensaje: 'Faltan campos obligatorios' });
  }

  try {
    const [result] = await db.query(
      `INSERT INTO observaciones_aprendices (aprendiz_id, texto_observacion, usuario_id) 
       VALUES (?, ?, ?)`,
      [aprendiz_id, texto_observacion, usuario_id]
    );

    res.status(201).json({ mensaje: 'Observación del aprendiz guardada exitosamente', id: result.insertId });
  } catch (error) {
    console.error('Error al guardar la observación del aprendiz:', error);
    res.status(500).json({ mensaje: 'Error del servidor' });
  }
};


const obtenerObservacionesPorAprendiz = async (req, res) => {
  const { aprendiz_id } = req.params;
  console.log(`📥 ID recibido en backend real: ${aprendiz_id}`);

  const sql = `
    SELECT 
      oa.id,
      oa.texto_observacion,
      oa.fecha_creacion,
      (SELECT u.nombres FROM usuarios u WHERE u.id = oa.usuario_id) AS autor_nombre,
      (SELECT u.apellidos FROM usuarios u WHERE u.id = oa.usuario_id) AS autor_apellido
    FROM observaciones_aprendices oa
    WHERE oa.aprendiz_id = ?
    ORDER BY oa.fecha_creacion DESC
  `;

  try {
    const [results] = await db.query(sql, [aprendiz_id]);
    console.log("✅ Observaciones encontradas:", results.length);
    res.status(200).json(results);
  } catch (err) {
    console.error('❌ Error al obtener observaciones:', err);
    res.status(500).json({ error: 'Error en la consulta SQL' });
  }
};











module.exports = {
  obtenerAprendizPorId,
  obtenerObservacionesPorAprendiz,
  crearObservacionAprendiz
};
