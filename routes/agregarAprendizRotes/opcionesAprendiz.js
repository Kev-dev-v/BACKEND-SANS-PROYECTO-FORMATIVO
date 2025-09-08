// routes/agregarAprendizRotes/opcionesAprendiz.js
const express = require('express');
const router = express.Router();

const {
  obtenerTiposDocumento,
  obtenerEstadosFicha,
  crearAprendiz
} = require('../../controllers/controllerAgregarAprendiz/ControllerAgregarApre');


// Las funciones deben ser válidas
router.get('/aprendices/tipos-documento', obtenerTiposDocumento);
router.get('/fichas_formacion/estados', obtenerEstadosFicha);
router.post('/aprendices', crearAprendiz);

module.exports = router;
