const pool = require('../../config/db'); 
// Importa el pool de conexión a la base de datos MySQL configurado en otro archivo.
// Esto permite ejecutar consultas SQL usando pool.query()

// Función para obtener los posibles valores del campo ENUM 'tipo_documento' en la tabla 'aprendices'
const obtenerTiposDocumento = async (req, res) => {
  try {
    // Consulta para obtener la definición de la columna 'tipo_documento' de la tabla 'aprendices'
    const [rows] = await pool.query("SHOW COLUMNS FROM aprendices WHERE Field = 'tipo_documento'");

    // Si no se encontró la columna, devuelve error 404 con mensaje
    if (rows.length === 0) return res.status(404).json({ message: 'Campo no encontrado' });

    // Obtiene la definición del tipo de dato (enum) de la columna
    const typeDefinition = rows[0].Type; 

    // Extrae los valores del enum usando expresión regular, remueve comillas y genera arreglo
    const enumValues = typeDefinition.match(/enum\((.*)\)/)[1]
      .replace(/'/g, '')  // Quita las comillas simples que rodean los valores
      .split(',');        // Separa por comas para obtener un arreglo con cada valor posible

    // Envía el arreglo de valores enum como respuesta JSON
    res.json(enumValues);
  } catch (error) {
    // Si ocurre algún error, lo registra en consola y responde con error 500 genérico
    console.error('Error obteniendo tipos de documento:', error.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
};

// Función para obtener los posibles estados de una ficha de formación, excluyendo 'finalizada' y 'deshabilitada'
const obtenerEstadosFicha = async (req, res) => {
  try {
    // Consulta para obtener la definición de la columna 'estado' de la tabla 'fichas_formacion'
    const [rows] = await pool.query("SHOW COLUMNS FROM fichas_formacion WHERE Field = 'estado'");

    // Si la columna no existe, devuelve error 404
    if (rows.length === 0) return res.status(404).json({ message: 'Campo no encontrado' });

    // Obtiene la definición del tipo enum de la columna
    const typeDefinition = rows[0].Type;

    // Extrae los valores enum y filtra para excluir los estados 'finalizada' y 'deshabilitada'
    const enumValues = typeDefinition.match(/enum\((.*)\)/)[1]
      .replace(/'/g, '')        // Quita las comillas simples
      .split(',')               // Convierte a arreglo
      .filter(value => value !== 'finalizada' && value !== 'deshabilitada'); // Filtra estados no deseados

    // Envía los valores filtrados en JSON
    res.json(enumValues);
  } catch (error) {
    // Log y respuesta de error 500 en caso de fallo
    console.error('Error obteniendo estados de ficha:', error.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
};

// Función para crear un nuevo aprendiz con validaciones y comprobación de duplicados
const crearAprendiz = async (req, res) => {
  try {
    // Extrae los datos enviados en el cuerpo de la petición
    const {
      tipo_documento,
      documento,
      nombres,
      apellidos,
      estado,
      ficha_id
    } = req.body;

    // Validación de campos obligatorios
    if (!tipo_documento || !documento || !nombres || !apellidos || !estado || !ficha_id) {
      return res.status(400).json({ message: 'Faltan datos obligatorios' });
    }

    // Verificar si ya existe un aprendiz con el mismo documento
    const [existe] = await pool.query('SELECT * FROM aprendices WHERE documento = ?', [documento]);

    if (existe.length > 0) {
      return res.status(409).json({
        message: 'Ya existe un aprendiz con este documento',
        aprendizExistente: existe[0]
      });
    }

    // Insertar nuevo aprendiz
    const [result] = await pool.query('INSERT INTO aprendices SET ?', req.body);
    const aprendizId = result.insertId;

    // Insertar relación con ficha
    await pool.query(
      'INSERT INTO aprendiz_ficha (aprendiz_id, ficha_id, estado) VALUES (?, ?, ?)',
      [aprendizId, ficha_id, estado]
    );

    res.status(201).json({ mensaje: 'Aprendiz creado con éxito', id: aprendizId });

  } catch (error) {
    console.error('❌ Error al guardar aprendiz:', error);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};


// Exporta las funciones para poder usarlas desde otros archivos o rutas
module.exports = {
  obtenerTiposDocumento,
  obtenerEstadosFicha,
  crearAprendiz
};
