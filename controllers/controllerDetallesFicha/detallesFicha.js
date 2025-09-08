

const pool = require("../../config/db");
const path = require('path');
const xlsx = require('xlsx');
const fs = require('fs');


const obtenerFichaPorId = async (req, res) => {
  const fichaId = req.params.id;

  console.log("📥 Solicitando ficha con ID:", fichaId);

  try {
    const [rows] = await pool.query(
      `
      SELECT 
        f.*, 
        pf.nombre_programa, 
        pf.nivel_programa,
        u.nombres AS jefe_nombres,
        u.apellidos AS jefe_apellidos,
        (SELECT COUNT(*) FROM aprendices a WHERE a.ficha_id = f.id) AS cantidad_aprendices
      FROM fichas_formacion f
      LEFT JOIN programa_formacion pf ON f.programa_formacion_id = pf.id
      LEFT JOIN usuarios u ON f.usuario_id = u.id
      WHERE f.id = ?
      `,
      [fichaId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Ficha no encontrada" });
    }

    const ficha = rows[0];
    ficha.jefe_ficha = ficha.jefe_nombres && ficha.jefe_apellidos
      ? `${ficha.jefe_nombres} ${ficha.jefe_apellidos}`
      : 'Sin asignar';

    delete ficha.jefe_nombres;
    delete ficha.jefe_apellidos;

    res.json(ficha);
  } catch (error) {
    console.error("❌ ERROR:", error.message);
    res.status(500).json({ error: "Error del servidor" });
  }
};



// Crear una nueva observación
const crearObservacion = async (req, res) => {
  const { ficha_id, texto_observacion, usuario_id } = req.body;

  // Validación
  if (!ficha_id || !texto_observacion || !usuario_id) {
    return res.status(400).json({ mensaje: 'Faltan campos obligatorios' });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO observaciones_fichas (ficha_id, texto_observacion, usuario_id) 
       VALUES (?, ?, ?)`,
      [ficha_id, texto_observacion, usuario_id]
    );

    res.status(201).json({ mensaje: 'Observación guardada exitosamente', id: result.insertId });
  } catch (error) {
    console.error('Error al guardar la observación:', error);
    res.status(500).json({ mensaje: 'Error del servidor' });
  }
};

const obtenerObservacionesPorFicha = async (req, res) => {
  const { fichaId } = req.params;

  try {
    const [fichaRows] = await pool.query(
      'SELECT numero_ficha, estado FROM fichas_formacion WHERE id = ?',
      [fichaId]
    );

    if (fichaRows.length === 0) {
      return res.status(404).json({ mensaje: "Ficha no encontrada" });
    }

    const numeroFicha = fichaRows[0].numero_ficha;
    const estadoFicha = fichaRows[0].estado;

    const [rows] = await pool.query(`
      SELECT 
        o.id,
        o.texto_observacion,
        o.fecha_creacion,
        u.nombres,
        u.apellidos
      FROM observaciones_fichas o
      LEFT JOIN usuarios u ON o.usuario_id = u.id
      WHERE o.ficha_id = ?
      ORDER BY o.fecha_creacion DESC
    `, [fichaId]);

    const observaciones = rows.map(obs => ({
      id: obs.id,
      fecha: new Date(obs.fecha_creacion).toLocaleDateString('es-CO'),
      autor: `${obs.nombres || 'Desconocido'} ${obs.apellidos || ''}`.trim(),
      texto: obs.texto_observacion
    }));

    res.json({
      numero_ficha: numeroFicha,
      estado: estadoFicha,
      observaciones
    });

  } catch (error) {
    console.error("Error al obtener observaciones:", error);
    res.status(500).json({ mensaje: "Error al obtener las observaciones" });
  }
};


const getEnums = async (req, res) => {
  try {
    // Corrige el nombre de la tabla: de 'fichas' a 'fichas_formacion'
    const [tipoOfertaRes] = await pool.query("SHOW COLUMNS FROM fichas_formacion LIKE 'tipo_oferta'");
    const [jornadaRes] = await pool.query("SHOW COLUMNS FROM fichas_formacion LIKE 'jornada'");
    const [estadoRes] = await pool.query("SHOW COLUMNS FROM fichas_formacion LIKE 'estado'");

    const parseEnum = (column) => {
      const enumStr = column.Type;
      if (!enumStr.startsWith("enum(")) {
        throw new Error("No es un ENUM válido");
      }
      return enumStr
        .match(/enum\((.*)\)/)[1]
        .split(',')
        .map(val => val.replace(/'/g, ''));
    };

    res.json({
      tipoOferta: parseEnum(tipoOfertaRes[0]),
      jornada: parseEnum(jornadaRes[0]),
      estado: parseEnum(estadoRes[0])
    });
  } catch (err) {
    console.error('❌ Error al obtener enums:', err);
    res.status(500).json({ error: 'Error al obtener los enums' });
  }
};

const normalizarEstado = (valor) => {
  const estado = (valor || '').toLowerCase().trim();
  if (estado.includes('lectiva')) return 'En etapa Lectiva';
  if (estado.includes('productiva')) return 'En Etapa Productiva';
  if (estado.includes('retiro')) return 'Retiro Voluntario';
  if (estado.includes('desertado')) return 'Desertado';
  if (estado.includes('deshabilitado')) return 'Deshabilitado';
  return 'En etapa Lectiva';
};


const editarFicha = async (req, res) => {
  const fichaId = req.params.id;
  const {
    denominacion,
    numero_ficha,
    tipo_oferta,
    jornada,
    estado,
    programa_formacion_id,
    fecha_inicio,
    fecha_fin
  } = req.body;

  const archivo = req.file;

  // Validación manual de campos obligatorios
  if (
    !denominacion ||
    !numero_ficha ||
    !tipo_oferta ||
    !jornada ||
    !estado ||
    !programa_formacion_id ||
    !fecha_inicio ||
    !fecha_fin
  ) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios'
    });
  }

  try {
    // 1. Actualizar la ficha
    await pool.query(
      `UPDATE fichas_formacion SET 
        denominacion = ?, 
        numero_ficha = ?, 
        tipo_oferta = ?, 
        jornada = ?, 
        estado = ?, 
        programa_formacion_id = ?, 
        fecha_inicio = ?, 
        fecha_fin = ?
      WHERE id = ?`,
      [
        denominacion,
        numero_ficha,
        tipo_oferta,
        jornada,
        estado,
        programa_formacion_id,
        fecha_inicio,
        fecha_fin,
        fichaId
      ]
    );

    // 2. Procesar archivo si existe
    if (archivo) {
      const workbook = xlsx.readFile(archivo.path);
      const hoja = workbook.Sheets[workbook.SheetNames[0]];
      const filas = xlsx.utils.sheet_to_json(hoja, { header: 1, defval: '' });
      const datos = filas.slice(13);

      const aprendicesMap = new Map();
      const resultados = [];

      datos.forEach((fila, index) => {
        const tipo_documento = fila[0]?.toString().trim();
        const documento = fila[1]?.toString().trim();
        const nombres = fila[2]?.toString().trim();
        const apellidos = fila[3]?.toString().trim();
        const estadoRaw = fila[4]?.toString().trim();
        const competencia = fila[5]?.toString().trim();
        const resultadoTexto = fila[6]?.toString().trim();
        const juicio = fila[7]?.toString().trim();
        const funcionario = fila[10]?.toString().trim();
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

        if (!nombres || !apellidos || !competencia || !resultadoTexto) return;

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
            ficha_id: fichaId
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

      await pool.query('DELETE FROM resultados_aprendizaje WHERE aprendiz_id IN (SELECT id FROM aprendices WHERE ficha_id = ?)', [fichaId]);
      await pool.query('DELETE FROM aprendiz_ficha WHERE ficha_id = ?', [fichaId]);
      await pool.query('DELETE FROM aprendices WHERE ficha_id = ?', [fichaId]);

      const aprendices = Array.from(aprendicesMap.values());
      const aprendizValues = aprendices.map(a => [
        a.tipo_documento,
        a.documento,
        a.nombres,
        a.apellidos,
        a.correo,
        a.telefono,
        a.estado,
        a.ficha_id
      ]);

      await pool.query(`
        INSERT INTO aprendices 
        (tipo_documento, documento, nombres, apellidos, correo, telefono, estado, ficha_id)
        VALUES ?`, [aprendizValues]);

      const [rows] = await pool.query(
        'SELECT id, nombres, apellidos FROM aprendices WHERE ficha_id = ?',
        [fichaId]
      );

      const aprendizIdMap = new Map();
      rows.forEach(row => {
        const key = `${row.nombres.trim()}_${row.apellidos.trim()}`;
        aprendizIdMap.set(key, row.id);
      });

      const fechaActual = new Date();
      const aprendizFichaInsert = Array.from(aprendicesMap.entries()).map(([key, aprendiz]) => {
        const aprendizId = aprendizIdMap.get(key);
        return [
          aprendizId,
          fichaId,
          aprendiz.estado,
          fechaActual,
          fechaActual
        ];
      });

      await pool.query(`
        INSERT INTO aprendiz_ficha 
        (aprendiz_id, ficha_id, estado, fecha_ingreso, fecha_actualizacion)
        VALUES ?`, [aprendizFichaInsert]);

      const resultadosInsert = resultados
        .filter(r => aprendizIdMap.has(r.aprendiz_key))
        .map(r => [
          aprendizIdMap.get(r.aprendiz_key),
          r.codigo,
          r.competencia,
          r.resultado,
          r.juicio,
          r.fecha || null,
          r.funcionario || null,
          programa_formacion_id
        ]);

      if (resultadosInsert.length > 0) {
        await pool.query(`
          INSERT INTO resultados_aprendizaje
          (aprendiz_id, codigo, competencia, resultado, juicio_evaluacion, fecha_juicio, funcionario, programa_formacion_id)
          VALUES ?`, [resultadosInsert]);
      }

      fs.unlinkSync(archivo.path);
    }

    res.json({ mensaje: 'Ficha actualizada correctamente' });

  } catch (error) {
    console.error('❌ Error al actualizar la ficha:', error);
    res.status(500).json({ error: 'Error al actualizar la ficha', detalle: error.message });
  }
};



const obtenerProgramas = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT id, nombre_programa, nivel_programa
      FROM programa_formacion;
    `);
    console.log("📦 Programas desde DB:", rows);  // <-- para verificar qué trae
    res.json(rows);
  } catch (error) {
    console.error('Error al obtener programas:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
};


const obtenerAprendicesPorFicha = async (req, res) => {
  const { fichaId } = req.params;

  console.log('🔍 Buscando aprendices de la ficha ID:', fichaId);

  try {
    const [rows] = await pool.query(
      `SELECT 
         a.*, 
         af.estado, 
         f.numero_ficha,
         pf.nombre_programa, 
         pf.nivel_programa
       FROM aprendices a
       INNER JOIN aprendiz_ficha af ON a.id = af.aprendiz_id
       INNER JOIN fichas_formacion f ON af.ficha_id = f.id
       INNER JOIN programa_formacion pf ON f.programa_formacion_id = pf.id
       WHERE af.ficha_id = ?`,
      [fichaId]
    );

    console.log('✅ Aprendices encontrados:', rows.length);

    if (rows.length === 0) {
      console.log('⚠️ No se encontraron aprendices para esta ficha.');
      return res.status(200).json({ programa: null, aprendices: [] });
    }

    const programa = {
      nombre: rows[0].nombre_programa,
      nivel_formacion: rows[0].nivel_programa,
    };

    const aprendices = rows.map(({ nombre_programa, nivel_programa, estado, ficha_id, numero_ficha, ...resto }) => ({
      ...resto,
      estado,
      ficha_id,
      numero_ficha
    }));

    console.log('📦 Datos enviados:', {
      programa,
      totalAprendices: aprendices.length,
    });

    res.status(200).json({ programa, aprendices });
  } catch (error) {
    console.error('❌ Error al obtener los aprendices:', error);
    res.status(500).json({ error: 'Error al obtener los aprendices' });
  }
};



const deshabilitarAprendiz = async (req, res) => {
  const { id } = req.params;

  try {
    // Consultar al aprendiz primero
    const [rows] = await pool.query(
      'SELECT nombres, apellidos FROM aprendices WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ mensaje: 'Aprendiz no encontrado' });
    }

    const aprendiz = rows[0];
    const nombreCompleto = `${aprendiz.nombres} ${aprendiz.apellidos}`;

    // Actualizar el estado en la tabla aprendices
    const [resultado] = await pool.query(
      'UPDATE aprendices SET estado = ? WHERE id = ?',
      ['Deshabilitado', id]
    );

    if (resultado.affectedRows === 0) {
      return res.status(404).json({ mensaje: 'No se pudo deshabilitar el aprendiz' });
    }

    // También actualizar el estado en la tabla aprendiz_ficha
    await pool.query(
      'UPDATE aprendiz_ficha SET estado = ? WHERE aprendiz_id = ?',
      ['Deshabilitado', id]
    );

    // Respuesta con el nombre del aprendiz
    res.status(200).json({
      mensaje: `El/a aprendiz ${nombreCompleto} fue deshabilitado correctamente`
    });

  } catch (error) {
    console.error('Error al deshabilitar el aprendiz:', error);
    res.status(500).json({ mensaje: 'Error del servidor' });
  }
};


const obtenerTodasFichas = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        f.id,
        f.numero_ficha,
        p.nombre_programa AS programa_nombre,
        p.nivel_programa
      FROM fichas_formacion f
      JOIN programa_formacion p ON f.programa_formacion_id = p.id
      ORDER BY f.numero_ficha;
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error al obtener fichas:', error);
    res.status(500).json({ error: 'Error del servidor' });
  }
};


const trasladarAprendiz = async (req, res) => {
  try {
    const { idAprendiz, idFichaOrigen, idFichaDestino } = req.body;

    if (!idAprendiz || !idFichaOrigen || !idFichaDestino) {
      return res.status(400).json({ mensaje: 'Faltan datos requeridos' });
    }

    if (idFichaOrigen === idFichaDestino) {
      return res.status(400).json({ mensaje: 'La ficha de destino no puede ser la misma que la ficha de origen' });
    }

    // Verificar si la ficha destino existe
    const [fichaDestino] = await pool.query('SELECT * FROM fichas_formacion WHERE id = ?', [idFichaDestino]);
    if (fichaDestino.length === 0) {
      return res.status(404).json({ mensaje: 'Ficha de destino no encontrada' });
    }

    // Obtener la ficha actual (última asignación del aprendiz)
    const [fichasAprendiz] = await pool.query(
      `SELECT af.ficha_id, af.estado, f.numero_ficha
       FROM aprendiz_ficha af
       INNER JOIN fichas_formacion f ON f.id = af.ficha_id
       WHERE af.aprendiz_id = ?
       ORDER BY af.id DESC
       LIMIT 1`,
      [idAprendiz]
    );

    if (fichasAprendiz.length === 0) {
      return res.status(403).json({ mensaje: 'Este aprendiz no está vinculado a ninguna ficha' });
    }

    const fichaActual = fichasAprendiz[0];

    // Validar que la ficha de origen sea la actual
    if (fichaActual.ficha_id != idFichaOrigen) {
      return res.status(403).json({
        mensaje: `Este aprendiz no se encuentra actualmente en la ficha indicada`,
        fichaActualId: fichaActual.ficha_id,
        numeroFichaActual: fichaActual.numero_ficha
      });
    }

    // Verificar si ya fue trasladado a la ficha destino anteriormente
    const [yaTrasladado] = await pool.query(
      `SELECT af.ficha_id, f.numero_ficha 
       FROM aprendiz_ficha af
       INNER JOIN fichas_formacion f ON af.ficha_id = f.id
       WHERE af.aprendiz_id = ? AND af.ficha_id = ? AND af.estado = 'Traslado'`,
      [idAprendiz, idFichaDestino]
    );

    if (yaTrasladado.length > 0) {
      return res.status(409).json({
        mensaje: `Este aprendiz ya fue trasladado a la ficha ${yaTrasladado[0].numero_ficha}`,
        fichaDestinoId: yaTrasladado[0].ficha_id,
        numeroFichaDestino: yaTrasladado[0].numero_ficha
      });
    }

    // Cambiar estado en la ficha origen a "Traslado"
    await pool.query(
      'UPDATE aprendiz_ficha SET estado = ? WHERE aprendiz_id = ? AND ficha_id = ?',
      ['Traslado', idAprendiz, idFichaOrigen]
    );

    // Insertar nueva relación o actualizar la existente en ficha destino
    const [relacionDestino] = await pool.query(
      'SELECT * FROM aprendiz_ficha WHERE aprendiz_id = ? AND ficha_id = ?',
      [idAprendiz, idFichaDestino]
    );

    if (relacionDestino.length > 0) {
      await pool.query(
        'UPDATE aprendiz_ficha SET estado = ? WHERE aprendiz_id = ? AND ficha_id = ?',
        ['Traslado', idAprendiz, idFichaDestino]
      );
    } else {
      await pool.query(
        'INSERT INTO aprendiz_ficha (aprendiz_id, ficha_id, estado) VALUES (?, ?, ?)',
        [idAprendiz, idFichaDestino, 'Traslado']
      );
    }

    // Actualizar la ficha actual del aprendiz en la tabla principal
    await pool.query(
      'UPDATE aprendices SET ficha_id = ?, estado = ? WHERE id = ?',
      [idFichaDestino, 'Traslado', idAprendiz]
    );

    return res.status(200).json({ mensaje: 'Aprendiz trasladado correctamente' });

  } catch (error) {
    console.error('Error al trasladar:', error);
    return res.status(500).json({ mensaje: 'Error en el servidor' });
  }
};

const obtenerFichaConJefe = (req, res) => {
  const fichaId = req.params.id;
  const sql = `
    SELECT 
      ff.*, 
      u.nombres AS jefe_nombres, 
      u.apellidos AS jefe_apellidos 
    FROM fichas_formacion ff
    LEFT JOIN usuarios u ON ff.usuario_id = u.id
    WHERE ff.id = ?
  `;

  pool.query(sql, [fichaId], (err, result) => {
    if (err) {
      console.error("Error al obtener la ficha:", err);
      return res.status(500).json({ error: "Error del servidor" });
    }

    if (result.length === 0) {
      return res.status(404).json({ error: "Ficha no encontrada" });
    }

    const ficha = result[0];
    ficha.jefe_ficha = ficha.jefe_nombres && ficha.jefe_apellidos
      ? `${ficha.jefe_nombres} ${ficha.jefe_apellidos}`
      : null;

    // Elimina los campos auxiliares si no quieres mandarlos
    delete ficha.jefe_nombres;
    delete ficha.jefe_apellidos;

    res.json(ficha);
  });
};

const generarDatosReporteFicha = async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Obtener datos generales de la ficha
    const [fichaRows] = await pool.query(`
      SELECT f.*, pf.nombre_programa, pf.nivel_programa,
             u.nombres AS jefe_nombres, u.apellidos AS jefe_apellidos
      FROM fichas_formacion f
      LEFT JOIN programa_formacion pf ON f.programa_formacion_id = pf.id
      LEFT JOIN usuarios u ON f.usuario_id = u.id
      WHERE f.id = ?
    `, [id]);

    if (fichaRows.length === 0) {
      return res.status(404).json({ mensaje: "Ficha no encontrada" });
    }

    const ficha = fichaRows[0];
    ficha.jefe_ficha = ficha.jefe_nombres && ficha.jefe_apellidos
      ? `${ficha.jefe_nombres} ${ficha.jefe_apellidos}`
      : 'Sin asignar';

    // 2. Obtener aprendices
    const [aprendices] = await pool.query(`
      SELECT * FROM aprendices WHERE ficha_id = ?
    `, [id]);

    // 3. Obtener observaciones
    const [observaciones] = await pool.query(`
      SELECT o.texto_observacion, o.fecha_creacion,
             u.nombres, u.apellidos
      FROM observaciones_fichas o
      LEFT JOIN usuarios u ON o.usuario_id = u.id
      WHERE o.ficha_id = ?
      ORDER BY o.fecha_creacion DESC
    `, [id]);

    const observacionesFormateadas = observaciones.map(obs => ({
      fecha: new Date(obs.fecha_creacion).toLocaleDateString('es-CO'),
      autor: `${obs.nombres || 'Desconocido'} ${obs.apellidos || ''}`.trim(),
      texto: obs.texto_observacion
    }));

    res.json({
      ficha,
      aprendices,
      observaciones: observacionesFormateadas
    });

  } catch (error) {
    console.error("Error generando datos del reporte:", error);
    res.status(500).json({ mensaje: "Error generando reporte" });
  }
};





module.exports = { 
    obtenerFichaPorId,
    crearObservacion,
    getEnums,
    editarFicha,
    obtenerProgramas,
    obtenerAprendicesPorFicha,
    deshabilitarAprendiz,
    trasladarAprendiz,
    obtenerTodasFichas,
    obtenerFichaConJefe,
    obtenerObservacionesPorFicha,
    generarDatosReporteFicha
 };

