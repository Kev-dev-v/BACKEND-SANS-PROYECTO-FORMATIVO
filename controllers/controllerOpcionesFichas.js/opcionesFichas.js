// Importa la instancia de conexión a la base de datos desde la configuración
const db = require('../../config/db');

/**
 * Controlador para obtener todos los programas de formación.
 * Realiza una consulta SQL para seleccionar los campos 'id' y 'nombre_programa'
 * desde la tabla 'programa_formacion'.
 */
const getProgramas = async (req, res) => {
  try {
    // Incluye también el campo nivel en la consulta
    const [results] = await db.query('SELECT id, nombre_programa, nivel_programa FROM programa_formacion');
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


/**
 * Función reutilizable para obtener los valores posibles de un campo ENUM en MySQL.
 * Recibe como parámetros el nombre de la tabla y el nombre del campo.
 * Utiliza 'SHOW COLUMNS' para acceder a la definición del campo y extraer los valores del ENUM.
 */
const getEnumValues = async (table, field) => {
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

/**
 * Controlador para obtener los tipos de oferta (ENUM) desde la tabla 'fichas_formacion'.
 */
const getTipoOfertas = async (req, res) => {
  try {
    // Obtiene los valores del ENUM 'tipo_oferta'
    const tipos = await getEnumValues('fichas_formacion', 'tipo_oferta');
    // Devuelve los tipos como respuesta JSON
    res.json(tipos);
  } catch (err) {
    // En caso de error, devuelve un error 500 con el mensaje del error
    res.status(500).json({ error: err.message });
  }
};

/**
 * Controlador para obtener las jornadas (ENUM) desde la tabla 'fichas_formacion'.
 */
const getJornadas = async (req, res) => {
  try {
    // Obtiene los valores del ENUM 'jornada'
    const jornadas = await getEnumValues('fichas_formacion', 'jornada');
    // Devuelve las jornadas como respuesta JSON
    res.json(jornadas);
  } catch (err) {
    // En caso de error, devuelve un error 500 con el mensaje del error
    res.status(500).json({ error: err.message });
  }
};

/**
 * Controlador para obtener los estados (ENUM) desde la tabla 'fichas_formacion'.
 */
const getEstados = async (req, res) => {
  try {
    console.log('Consultando estados desde la tabla FICHAS_FORMACION...');

    // Obtener todos los valores del ENUM
    const estados = await getEnumValues('fichas_formacion', 'estado');

    // Verifica si se debe filtrar (por ejemplo: ?filtrar=true)
    const { filtrar } = req.query;

    let resultado = estados;

    if (filtrar === 'true') {
      resultado = estados.filter(e => 
        e !== 'deshabilitada' && e !== 'finalizada'
      );
    }

    res.json(resultado);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


const getEstadosAprendices = async (req, res) => {
  try {
    console.log('Consultando estados desde la tabla APRENDICES...');

    const incluirInactivos = req.query.incluirInactivos === 'true'; // valor opcional en la URL

    // Obtener todos los valores del ENUM de la columna `estado`
    const estados = await getEnumValues('aprendices', 'estado');

    // Filtrar si no se quieren los inactivos
    const estadosFiltrados = incluirInactivos
      ? estados
      : estados.filter(
          estado =>
            estado.toLowerCase() !== 'deshabilitado' &&
            estado.toLowerCase() !== 'traslado'
        );

    res.json(estadosFiltrados);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};


// Exporta todos los controladores definidos para poder usarlos en las rutas u otros módulos
module.exports = {
  getProgramas,
  getTipoOfertas,
  getJornadas,
  getEstados,
  getEstadosAprendices
};
