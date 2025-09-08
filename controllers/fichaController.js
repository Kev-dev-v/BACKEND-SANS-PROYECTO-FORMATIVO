const fichaModel = require('../models/fichaModel'); // Importa el modelo de fichas (aunque no se usa en este código)
const db = require('../config/db'); // Importa la configuración y conexión a la base de datos
const xlsx = require('xlsx'); // Librería para leer archivos Excel
const path = require('path'); // Módulo para manejo de rutas de archivos
const fs = require('fs'); // Módulo para manejo de sistema de archivos (leer, borrar archivos, etc.)


/**
 * Obtiene los posibles valores del campo ENUM 'nivel_programa' de la tabla programa_formacion.
 * Responde con un JSON que contiene los valores disponibles.
 */
const getNivelesPrograma = async (req, res) => {
  try {
    // Consulta la estructura de la columna 'nivel_programa' para obtener sus valores ENUM
    const [rows] = await db.query(
      "SHOW COLUMNS FROM programa_formacion LIKE 'nivel_programa'"
    );

    // Extrae los valores ENUM de la definición de la columna
    const enumValues = rows[0].Type.match(/enum\((.*)\)/)[1]
      .split(',')
      .map(value => value.replace(/'/g, '')); // Limpia las comillas simples de cada valor

    // Envía la lista de valores como respuesta JSON
    res.json(enumValues);
  } catch (error) {
    console.error('Error al obtener niveles de programa:', error);
    res.status(500).json({ message: 'Error al obtener niveles' });
  }
};


/**
 * Obtiene todas las fichas de formación con filtros opcionales por programa, número y nivel.
 * Devuelve un arreglo JSON con las fichas encontradas.
 */
const getAllFichas = async (req, res) => {
  try {
    const { programa, numero, nivel } = req.query;

    // Base + join condicional
    let query = `
      SELECT f.*
      FROM fichas_formacion f
      ${nivel ? 'JOIN programa_formacion p ON p.id = f.programa_formacion_id' : ''}
      WHERE f.estado <> ?
    `;
    const params = ['deshabilitada']; // 👈 compara como parámetro

    if (programa) {
      query += ' AND f.programa_formacion_id = ?';
      params.push(programa);
    }

    if (numero) {
      // numero_ficha es INT; para búsquedas parciales usa CAST
      query += ' AND CAST(f.numero_ficha AS CHAR) LIKE ?';
      params.push(`%${numero}%`);
    }

    if (nivel) {
      query += ' AND p.nivel_programa = ?';
      params.push(nivel);
    }

    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error al obtener fichas:', error);
    res.status(500).json({ error: 'Error al obtener fichas' });
  }
};



/**
 * Cambia el estado de una ficha a 'deshabilitada' por su ID.
 * Utiliza una transacción para asegurar la integridad.
 */
const disableFicha = async (req, res) => {
  let conn;
  try {
    const { id } = req.params;

    conn = await db.getConnection(); // Obtiene conexión para transacción
    await conn.beginTransaction(); // Inicia transacción

    // Actualiza estado de la ficha a 'deshabilitada'
    await conn.query(
      `UPDATE fichas_formacion SET estado = 'deshabilitada' WHERE id = ?`,
      [id]
    );

    await conn.commit(); // Confirma cambios
    res.json({ message: 'Ficha deshabilitada correctamente' });
  } catch (error) {
    if (conn) await conn.rollback(); // Revertir si hay error
    console.error('❌ Error al deshabilitar ficha:', error);
    res.status(500).json({ error: 'Error al deshabilitar ficha' });
  } finally {
    if (conn) conn.release(); // Libera la conexión
  }
};


/**
 * Crea una ficha de formación y opcionalmente inserta aprendices desde un archivo Excel.
 * Valida campos obligatorios, revisa duplicados y maneja transacciones.
 */
const normalizarEstado = (valor) => {
  const estado = (valor || '').toLowerCase().trim();
  if (estado.includes('lectiva')) return 'En etapa Lectiva';
  if (estado.includes('productiva')) return 'En Etapa Productiva';
  if (estado.includes('retiro')) return 'Retiro Voluntario';
  if (estado.includes('desertado')) return 'Desertado';
  if (estado.includes('deshabilitado')) return 'Deshabilitado';
  return 'En etapa Lectiva';
};


const createFicha = async (req, res) => {
  const conn = await db.getConnection(); // 👈 toma una conexión del pool
  try {
    const {
      numero_ficha,
      denominacion,
      estado,
      fecha_inicio,
      fecha_fin,
      modalidad,
      jornada,
      tipo_oferta,
      programa_formacion_id,
      usuario_id
    } = req.body;

    const archivo = req.file;
    if (!numero_ficha) return res.status(400).json({ message: 'Número de ficha es requerido.' });
    if (!archivo) return res.status(400).json({ message: 'No se subió ningún archivo.' });

    // 1) Leer y validar archivo ANTES de tocar BD
    let workbook;
    try {
      workbook = xlsx.readFile(archivo.path);
    } catch {
      fs.unlinkSync(archivo.path);
      return res.status(400).json({ message: 'El archivo no es válido o está corrupto.' });
    }

    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    const filas = xlsx.utils.sheet_to_json(hoja, { header: 1, defval: '' });
    const datos = filas.slice(13); // Saltar encabezados

    if (datos.length === 0) {
      fs.unlinkSync(archivo.path);
      return res.status(400).json({ message: 'El archivo está vacío o no contiene datos de aprendices.' });
    }

    const aprendicesMap = new Map();
    const resultados = [];
    let archivoInvalido = false;

    // (opcional) valores permitidos para tipo_documento si tu columna es ENUM
    const TIPOS_DOC_VALIDOS = new Set(['CC','TI','CE','PEP','PAS']); // ajusta a tus ENUM reales

    datos.forEach((fila, index) => {
      const filaExcel = index + 14; // para mensajes
      const tipo_documento = (fila[0] ?? '').toString().trim();
      const documento = (fila[1] ?? '').toString().trim();
      const nombres = (fila[2] ?? '').toString().trim();
      const apellidos = (fila[3] ?? '').toString().trim();
      const estadoRaw = (fila[4] ?? '').toString().trim();
      const competencia = (fila[5] ?? '').toString().trim();
      const resultadoTexto = (fila[6] ?? '').toString().trim();
      const juicio = (fila[7] ?? '').toString().trim();
      const funcionario = (fila[10] ?? '').toString().trim();

      let fecha = null;
      if (fila[11]) {
        if (typeof fila[11] === 'number') {
          const parsed = xlsx.SSF.parse_date_code(fila[11]);
          if (parsed) {
            const { y, m, d, H, M, S } = parsed;
            fecha = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} ${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}:${String(Math.floor(S)).padStart(2, '0')}`;
          }
        } else {
          fecha = fila[11].toString().trim();
        }
      }

      // Reglas mínimas
      if (!nombres || !apellidos || !competencia || !resultadoTexto) {
        archivoInvalido = true;
        console.warn(`⚠️ Fila ${filaExcel} incompleta (nombres/apellidos/competencia/resultado).`);
        return;
      }
      // Valida ENUM de tipo_documento si aplica (evita "Data truncated")
      if (tipo_documento && !TIPOS_DOC_VALIDOS.has(tipo_documento)) {
        archivoInvalido = true;
        console.warn(`⚠️ Fila ${filaExcel}: tipo_documento inválido "${tipo_documento}".`);
        return;
      }

      const key = `${nombres}_${apellidos}`;
      if (!aprendicesMap.has(key)) {
        aprendicesMap.set(key, {
          tipo_documento,
          documento,
          nombres,
          apellidos,
          correo: '',
          telefono: '',
          estado: normalizarEstado(estadoRaw),
          ficha_id: null
        });
      }

      const matchCodigo = resultadoTexto.match(/^(\d{6})\s*-/);
      const codigo = matchCodigo ? matchCodigo[1] : '000000';

      resultados.push({
        aprendiz_key: key,
        codigo,
        competencia,
        resultado: resultadoTexto,
        juicio,
        fecha,
        funcionario
      });
    });

    if (archivoInvalido || aprendicesMap.size === 0) {
      fs.unlinkSync(archivo.path);
      return res.status(400).json({ message: 'El archivo contiene datos inválidos o incompletos. No se creó la ficha.' });
    }

    // 2) *** TRANSACCIÓN ***
    await conn.beginTransaction();

    // Inserta ficha (asegúrate de tener UNIQUE en numero_ficha)
    await conn.query(`
      INSERT INTO fichas_formacion 
      (numero_ficha, denominacion, estado, fecha_inicio, fecha_fin, modalidad, jornada, tipo_oferta, archivo, programa_formacion_id, usuario_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      numero_ficha, denominacion, estado, fecha_inicio || null, fecha_fin || null,
      modalidad || '', jornada, tipo_oferta, archivo.filename, programa_formacion_id, usuario_id
    ]);

    const [fichaRows] = await conn.query(
      'SELECT id FROM fichas_formacion WHERE numero_ficha = ? FOR UPDATE',
      [numero_ficha]
    );
    if (fichaRows.length === 0) {
      throw new Error('Ficha no encontrada después de insertar.');
    }
    const fichaFormacionId = fichaRows[0].id;

    // Insertar aprendices
    const valuesApr = Array.from(aprendicesMap.values()).map(a => [
      a.tipo_documento || null,
      a.documento || null,
      a.nombres,
      a.apellidos,
      a.correo || null,
      a.telefono || null,
      a.estado || 'Activo',
      fichaFormacionId
    ]);

    await conn.query(`
      INSERT INTO aprendices
      (tipo_documento, documento, nombres, apellidos, correo, telefono, estado, ficha_id)
      VALUES ?
    `, [valuesApr]);

    // Mapear ids de aprendices
    const [rowsApr] = await conn.query(
      'SELECT id, nombres, apellidos FROM aprendices WHERE ficha_id = ?',
      [fichaFormacionId]
    );
    const aprendizIdMap = new Map();
    rowsApr.forEach(row => {
      const key = `${row.nombres.trim()}_${row.apellidos.trim()}`;
      aprendizIdMap.set(key, row.id);
    });

    // Insertar aprendiz_ficha
    const fechaActual = new Date();
    const valuesAprFicha = Array.from(aprendicesMap.entries()).map(([key, aprendiz]) => ([
      aprendizIdMap.get(key),
      fichaFormacionId,
      aprendiz.estado || 'Activo',
      fechaActual,
      fechaActual
    ]));

    await conn.query(`
      INSERT INTO aprendiz_ficha
      (aprendiz_id, ficha_id, estado, fecha_ingreso, fecha_actualizacion)
      VALUES ?
    `, [valuesAprFicha]);

    // Insertar resultados
    const resultadosInsert = resultados
      .filter(r => aprendizIdMap.has(r.aprendiz_key))
      .map(r => [
        aprendizIdMap.get(r.aprendiz_key),
        r.codigo,
        r.competencia,
        r.resultado,
        r.juicio || null,
        r.fecha || null,
        r.funcionario || null,
        programa_formacion_id
      ]);

    if (resultadosInsert.length > 0) {
      await conn.query(`
        INSERT INTO resultados_aprendizaje
        (aprendiz_id, codigo, competencia, resultado, juicio_evaluacion, fecha_juicio, funcionario, programa_formacion_id)
        VALUES ?
      `, [resultadosInsert]);
    }

    await conn.commit(); // ✅ todo OK
    fs.unlinkSync(archivo.path);
    return res.status(200).json({ message: 'Ficha, aprendices y resultados creados correctamente.' });

  } catch (error) {
    console.error('❌ Error al crear ficha (rollback):', error);
    try { await conn.rollback(); } catch {}
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    // Si falló por duplicado de numero_ficha, avisa claro
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Ya existe una ficha con ese número.' });
    }
    return res.status(500).json({ message: 'Error al crear ficha', error: error.message });
  } finally {
    try { conn.release(); } catch {}
  }
};




/**
 * Verifica si existe una ficha con un número dado.
 * Devuelve { existe: true/false } en JSON.
 */
const checkFichaExists = async (req, res) => {
  const { numero } = req.params;
  try {
    const [rows] = await db.query(
      'SELECT COUNT(*) AS total FROM fichas_formacion WHERE numero_ficha = ?',
      [numero]
    );
    // Verifica si el conteo es mayor a 0 para determinar existencia
    const existe = rows[0].total > 0;
    res.json({ existe });
  } catch (error) {
    console.error('Error al verificar número de ficha:', error);
    res.status(500).json({ error: 'Error al verificar número de ficha' });
  }
};


/**
 * Obtiene todas las fichas asociadas a un programa de formación específico.
 * Recibe el ID del programa por params y responde con las fichas encontradas.
 */
const obtenerFichasPorPrograma = async (req, res) => {
  const { idPrograma } = req.params;

  try {
    const [fichas] = await db.query(
      'SELECT * FROM fichas_formacion WHERE programa_formacion_id = ?',
      [idPrograma]
    );

    res.json(fichas);
  } catch (error) {
    console.error('Error al obtener fichas por programa:', error);
    res.status(500).json({ mensaje: 'Error del servidor' });
  }
};
const obtenerFichasPorUsuario = async (req, res) => {
  const idUsuario = req.params.id;  // o el nombre que uses en la ruta

  if (!idUsuario) {
    return res.status(400).json({ mensaje: 'ID de usuario no proporcionado' });
  }

  try {
    const [fichas] = await db.query(
      `SELECT ff.*, pf.nombre_programa AS programa
       FROM fichas_usuarios fu
       JOIN fichas_formacion ff ON fu.ficha_id = ff.id
       LEFT JOIN programa_formacion pf ON ff.programa_formacion_id = pf.id
       WHERE fu.usuario_id = ? AND ff.estado != 'deshabilitada'`,
      [idUsuario]  // aquí pasamos el parámetro para reemplazar ?
    );

    res.json(fichas);
  } catch (error) {
    console.error('Error al obtener fichas por usuario:', error);
    res.status(500).json({ mensaje: 'Error del servidor' });
  }
};

// POST /api/fichas/asignar

const asignarFicha = async (req, res) => {
  const { usuario_id, ficha_id } = req.body;
  console.log('Datos recibidos para asignar ficha:', req.body);

  try {
    // Verificar si el usuario ya está asignado a la ficha
    const [existe] = await db.query(
      'SELECT 1 FROM fichas_usuarios WHERE usuario_id = ? AND ficha_id = ?',
      [usuario_id, ficha_id]
    );

    if (existe.length > 0) {
      return res.status(400).json({ mensaje: 'Este usuario ya está asignado a esta ficha.' });
    }

    // Insertar en fichas_usuarios
    await db.query(
      'INSERT INTO fichas_usuarios (usuario_id, ficha_id) VALUES (?, ?)',
      [usuario_id, ficha_id]
    );

    // Actualizar el campo usuario_id de fichas_formacion solo si quieres asignarlo como jefe
    await db.query(
      'UPDATE fichas_formacion SET usuario_id = ? WHERE id = ?',
      [usuario_id, ficha_id]
    );

    res.status(200).json({ mensaje: 'Ficha asignada correctamente y jefe actualizado.' });
  } catch (error) {
    console.error('Error al asignar ficha:', error);
    res.status(500).json({ mensaje: 'Error al asignar ficha.' });
  }
};



const obtenerTodasFichas = async (req, res) => {
  try {
    const [fichas] = await db.query(`
      SELECT 
        ff.id,
        ff.numero_ficha,
        pf.nivel_programa AS nivel,
        pf.nombre_programa AS nombre
      FROM fichas_formacion ff
      LEFT JOIN programa_formacion pf ON ff.programa_formacion_id = pf.id
      WHERE ff.estado != 'deshabilitada'
    `);

    res.json(fichas);
  } catch (error) {
    console.error('Error al obtener fichas:', error);
    res.status(500).json({ mensaje: 'Error al obtener fichas' });
  }
};


// Exporta las funciones para ser usadas en rutas o controladores
module.exports = {
  getAllFichas,
  createFicha,
  disableFicha,
  checkFichaExists,
  obtenerFichasPorPrograma,
  obtenerFichasPorUsuario,
  getNivelesPrograma,
  asignarFicha,
  obtenerTodasFichas
};
