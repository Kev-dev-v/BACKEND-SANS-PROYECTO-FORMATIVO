const db = require('../config/db');
// Importa la configuración de la base de datos para ejecutar consultas SQL.

// Función para obtener fichas de formación
// Parámetro includeDisabled indica si se incluyen fichas deshabilitadas o no (false por defecto)
const getFichas = async (includeDisabled = false) => {
  // Define la consulta SQL según si se quieren incluir fichas deshabilitadas o no
  const query = includeDisabled
    ? "SELECT * FROM fichas_formacion" // Si includeDisabled es true, trae todas las fichas
    : "SELECT * FROM fichas_formacion WHERE estado != 'deshabilitada'"; // Si es false, solo las activas

  // Ejecuta la consulta y obtiene las filas resultantes
  const [rows] = await db.execute(query);

  // Retorna las filas con los datos de las fichas
  return rows;
};

// Función para crear una ficha nueva en la base de datos
// Recibe un objeto con los datos de la ficha a insertar
const createFicha = async (data) => {
  // Desestructura las propiedades necesarias del objeto data
  const {
    denominacion,
    numero_ficha,
    tipo_oferta,
    jornada,
    estado,
    fecha_inicio,
    fecha_fin,
    archivo
  } = data;

  // Consulta SQL para insertar una nueva ficha en la tabla fichas_formacion
  const sql = `INSERT INTO fichas_formacion
    (denominacion, numero_ficha, tipo_oferta, jornada, estado, fecha_inicio, fecha_fin, archivo)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

  // Arreglo con los valores que serán insertados, usa null si algún valor es undefined o null
  const values = [
    denominacion ?? null,
    numero_ficha ?? null,
    tipo_oferta ?? null,
    jornada ?? null,
    estado ?? null,
    fecha_inicio ?? null,
    fecha_fin ?? null,
    archivo ?? null
  ];

  // Ejecuta la consulta con los valores proporcionados
  const [result] = await db.execute(sql, values);

  // Retorna el resultado de la inserción (por ejemplo, id insertado)
  return result;
};

// Función para actualizar una ficha existente
// Recibe el id de la ficha y un objeto con los datos actualizados
const updateFicha = async (id, fichaData) => {
  // Desestructura los campos que pueden actualizarse
  const {
    numero_ficha,
    codigo_programa,
    version,
    denominacion,
    estado,
    fecha_inicio,
    fecha_fin,
    modalidad,
    regional,
    centro_formacion,
    fecha_reporte,
    jornada,
    tipo_oferta
  } = fichaData;

  // Ejecuta la consulta SQL de actualización con los nuevos valores
  await db.execute(
    `UPDATE fichas_formacion SET
      numero_ficha = ?, codigo_programa = ?, version = ?, denominacion = ?, estado = ?,
      fecha_inicio = ?, fecha_fin = ?, modalidad = ?, regional = ?, centro_formacion = ?,
      fecha_reporte = ?, jornada = ?, tipo_oferta = ?
     WHERE id = ?`,
    [
      numero_ficha, codigo_programa, version, denominacion, estado,
      fecha_inicio, fecha_fin, modalidad, regional, centro_formacion,
      fecha_reporte, jornada, tipo_oferta, id
    ]
  );
};

// Función para deshabilitar una ficha, cambiando su estado a 'deshabilitada'
// Recibe el id de la ficha a deshabilitar
const disableFicha = async (id) => {
  // Ejecuta la consulta para actualizar el estado de la ficha a 'deshabilitada'
  await db.execute(
    `UPDATE fichas_formacion SET estado = 'deshabilitada' WHERE id = ?`,
    [id]
  );
};

// Exporta las funciones para ser usadas en otras partes de la aplicación
module.exports = {
  getFichas,
  createFicha,
  updateFicha,
  disableFicha
};
