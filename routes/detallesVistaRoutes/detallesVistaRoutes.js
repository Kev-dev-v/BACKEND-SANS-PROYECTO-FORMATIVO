const express = require('express');
const router = express.Router();
const multer = require('multer');
const ControllerDetallesFicha = require('../../controllers/controllerDetallesFicha/detallesFicha');

const upload = multer({ dest: 'uploads/' });

router.get('/aprendices/ficha/:fichaId', ControllerDetallesFicha.obtenerAprendicesPorFicha);


// Ruta para obtener todas las fichas
router.get('/fichasTraslado', ControllerDetallesFicha.obtenerTodasFichas);

// Ruta para obtener una ficha por su ID 
router.get('/fichas/:id', ControllerDetallesFicha.obtenerFichaPorId);

// Ruta para trasladar aprendiz
router.post('/aprendices/trasladar', ControllerDetallesFicha.trasladarAprendiz);

router.put('/deshabilitar/:id', ControllerDetallesFicha.deshabilitarAprendiz);

// Ruta para obtener una ficha por su ID
router.get('/enums', ControllerDetallesFicha.getEnums);

router.post('/crear-observacion', ControllerDetallesFicha.crearObservacion);

router.put('/fichas/editar/:id', upload.single('archivo'), ControllerDetallesFicha.editarFicha)

router.get('/programas-editar', ControllerDetallesFicha.obtenerProgramas);

router.get('/por-ficha/:fichaId', ControllerDetallesFicha.obtenerAprendicesPorFicha);

router.get('/ficha/:id/jefe', ControllerDetallesFicha.obtenerFichaConJefe);

router.get('/observaciones/ficha/:fichaId', ControllerDetallesFicha.obtenerObservacionesPorFicha);

router.get('/reporte-ficha/:id', ControllerDetallesFicha.generarDatosReporteFicha);


module.exports = router;

