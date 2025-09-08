const db = require('../../config/db');

// Obtener estadísticas generales
const obtenerEstadisticas = async (req, res) => {
  try {
    const [lectiva] = await db.query(`SELECT COUNT(*) AS total FROM aprendices WHERE estado = 'En etapa Lectiva'`);
    const [practica] = await db.query(`SELECT COUNT(*) AS total FROM aprendices WHERE estado = 'En Etapa Productiva'`);
    const [total] = await db.query(`SELECT COUNT(*) AS total FROM aprendices`);

    res.json({
      etapa_lectiva: lectiva[0].total,
      etapa_practica: practica[0].total,
      total_inscritos: total[0].total,
    });
  } catch (error) {
    console.error('Error al obtener estadísticas:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// Obtener fichas en formación
const obtenerFichasEnFormacion = async (req, res) => {
  try {
    const [fichas] = await db.query(`
      SELECT f.id, f.numero_ficha, f.denominacion AS programa, f.estado
      FROM fichas_formacion f
    `);
    res.json(fichas);
  } catch (error) {
    console.error('Error al obtener fichas:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// Obtener programas de formación
const obtenerProgramasFormacion = async (req, res) => {
  try {
    const [programas] = await db.query(`
     SELECT 
        pf.id,
        pf.nombre_programa AS programa, 
        pf.codigo_programa, 
        pf.nivel_programa, 
        ff.tipo_oferta
        FROM programa_formacion pf
        JOIN fichas_formacion ff 
        ON pf.id = ff.programa_formacion_id
        LIMIT 10;
    `);
    res.json(programas);
  } catch (error) {
    console.error('Error al obtener programas:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

module.exports = {
  obtenerEstadisticas,
  obtenerFichasEnFormacion,
  obtenerProgramasFormacion,
};
