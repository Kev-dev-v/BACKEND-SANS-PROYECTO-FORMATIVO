const db = require("../../config/db");

const getEnumValuesEditar = async (table, field) => {
  // Ejecuta una consulta SQL para obtener la definición del campo específico
  const [rows] = await db.query(`SHOW COLUMNS FROM \`${table}\` WHERE Field = ?`, [field]);

  // Si no se encuentra el campo, lanza un error
  if (rows.length === 0) throw new Error(`Campo '${field}' no encontrado en la tabla '${table}'`);

  // Extrae los valores del ENUM, elimina espacios y comillas simples, y los devuelve como un array
  return rows[0].Type
    .match(/enum\((.*)\)/)[1]           // Extrae la parte del ENUM que contiene los valores
    .split(',')                         // Separa los valores por comas
    .map(v => v.trim().replace(/'/g, '')); // Limpia los valores (quita espacios y comillas)
};

const getEstadosEditar = async (req, res) => {
  try {
    console.log('Consultando estados desde la tabla APRENDICES...');
    
    const estados = await getEnumValuesEditar('aprendices', 'estado');
    
    // ❌ Excluir "traslado" y "deshabilitado"
    const estadosFiltrados = estados.filter(estado => 
      estado !== 'Traslado' && estado !== 'Deshabilitado'
    );

    res.json(estadosFiltrados);
  } catch (err) {
    console.error('Error en getEstadosEditar:', err);
    res.status(500).json({ error: err.message });
  }
};

const getIdDocuments = async (req, res) => {
    try{
        console.log('Consultando los Docuemntos de la tabla APRENDICES...');
        const documents = await getEnumValuesEditar('aprendices', 'tipo_documento');
        res.json(documents);
    } catch(err){
        console.error('Error en getIdDocuments:', err);
        res.status(500).json({ error: err.message });
    }
};

const updateAprendiz = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      tipo_documento,
      documento,
      nombres,
      apellidos,
      estado
    } = req.body;

    const campos = {
      tipo_documento,
      documento,
      nombres,
      apellidos,
      estado
    };

    // Validación de campos vacíos
    for (const [campo, valor] of Object.entries(campos)) {
      if (!valor || valor.trim() === '') {
        return res.status(400).json({ message: `El campo "${campo}" está vacío.` });
      }
    }

    // Actualiza en la tabla aprendices
    const result = await db.query(
      `UPDATE aprendices SET 
        tipo_documento = ?, 
        documento = ?, 
        nombres = ?, 
        apellidos = ?, 

        estado = ?
      WHERE id = ?`,
      [tipo_documento, documento, nombres, apellidos, estado, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Aprendiz no encontrado' });
    }

    // También actualiza el estado en la tabla aprendiz_ficha (para todas las fichas del aprendiz)
    await db.query(
      `UPDATE aprendiz_ficha SET estado = ? WHERE aprendiz_id = ?`,
      [estado, id]
    );

    res.status(200).json({ message: 'Aprendiz actualizado correctamente (incluyendo estado en aprendiz_ficha)' });

  } catch (error) {
    console.error('Error en updateAprendiz:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};



module.exports = {
    getEstadosEditar,
    getEnumValuesEditar,
    getIdDocuments,
    updateAprendiz
}