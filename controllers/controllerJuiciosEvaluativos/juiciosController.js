const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');
const db = require('../../config/db');

const normalizarEstado = (valor) => {
  const estado = (valor || '').toLowerCase().trim();
  if (estado.includes('lectiva')) return 'En etapa Lectiva';
  if (estado.includes('productiva')) return 'En Etapa Productiva';
  if (estado.includes('retiro')) return 'Retiro Voluntario';
  if (estado.includes('desertado')) return 'Desertado';
  if (estado.includes('deshabilitado')) return 'Deshabilitado';
  return 'En etapa Lectiva';
};


const cargarJuiciosEvaluativos = async (req, res) => {
  try {
    const archivo = req.file;
    const { fichaId } = req.body; // <-- CAMBIO AQUÍ

    if (!archivo) return res.status(400).json({ mensaje: 'No se subió ningún archivo.' });
    if (!fichaId) {
      fs.unlinkSync(archivo.path);
      return res.status(400).json({ mensaje: 'ID de ficha requerido.' });
    }

    const [fichas] = await db.query('SELECT * FROM fichas_formacion WHERE id = ?', [fichaId]); // <-- CAMBIO AQUÍ
    if (fichas.length === 0) {
      fs.unlinkSync(archivo.path);
      return res.status(404).json({ mensaje: 'Ficha no encontrada.' });
    }

    const ficha = fichas[0];

    // Reemplazar archivo anterior si existe
    if (ficha.archivo) {
      const rutaAnterior = path.join(__dirname, '..', 'uploads', 'juicios', ficha.archivo);
      if (fs.existsSync(rutaAnterior)) fs.unlinkSync(rutaAnterior);
    }

    // Guardar nuevo archivo
    await db.query('UPDATE fichas_formacion SET archivo = ? WHERE id = ?', [archivo.filename, ficha.id]);

    // Eliminar registros anteriores
    await db.query('DELETE ra FROM resultados_aprendizaje ra JOIN aprendices a ON ra.aprendiz_id = a.id WHERE a.ficha_id = ?', [ficha.id]);
    await db.query('DELETE FROM aprendiz_ficha WHERE ficha_id = ?', [ficha.id]);
    await db.query('DELETE FROM aprendices WHERE ficha_id = ?', [ficha.id]);

    // Leer Excel
    const workbook = xlsx.readFile(archivo.path);
    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    const filas = xlsx.utils.sheet_to_json(hoja, { header: 1, defval: '' });
    const datos = filas.slice(13);

    const aprendicesMap = new Map();
    const resultados = [];

    datos.forEach((fila) => {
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
          ficha_id: ficha.id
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

    const insertValues = Array.from(aprendicesMap.values());
    if (insertValues.length === 0) {
      fs.unlinkSync(archivo.path);
      return res.status(400).json({ mensaje: 'El archivo no contiene aprendices válidos.' });
    }

    const values = insertValues.map(a => [
      a.tipo_documento,
      a.documento,
      a.nombres,
      a.apellidos,
      a.correo,
      a.telefono,
      a.estado,
      a.ficha_id
    ]);

    await db.query(`
      INSERT INTO aprendices
      (tipo_documento, documento, nombres, apellidos, correo, telefono, estado, ficha_id)
      VALUES ?
    `, [values]);

    const [rows] = await db.query('SELECT id, nombres, apellidos FROM aprendices WHERE ficha_id = ?', [ficha.id]);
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
        ficha.id,
        aprendiz.estado,
        fechaActual,
        fechaActual
      ];
    });

    await db.query(`
      INSERT INTO aprendiz_ficha
      (aprendiz_id, ficha_id, estado, fecha_ingreso, fecha_actualizacion)
      VALUES ?
    `, [aprendizFichaInsert]);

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
        ficha.programa_formacion_id
      ]);

    if (resultadosInsert.length > 0) {
      await db.query(`
        INSERT INTO resultados_aprendizaje
        (aprendiz_id, codigo, competencia, resultado, juicio_evaluacion, fecha_juicio, funcionario, programa_formacion_id)
        VALUES ?
      `, [resultadosInsert]);
    }

    fs.unlinkSync(archivo.path);
    return res.status(200).json({ mensaje: 'Archivo reemplazado y datos recargados correctamente.' });

  } catch (error) {
    console.error('❌ Error al subir juicio evaluativo:', error);
    return res.status(500).json({ mensaje: 'Error interno', error: error.message });
  }
};


module.exports = { cargarJuiciosEvaluativos };
