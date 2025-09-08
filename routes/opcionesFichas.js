const express = require('express');
const router = express.Router();
const programaController = require('../controllers/controllerOpcionesFichas.js/opcionesFichas');

// Obtener todos los programas
router.get('/programas', programaController.getProgramas);

// Obtener tipos de ofertas desde BD
router.get('/tipo_ofertas', programaController.getTipoOfertas);

// Obtener jornadas desde BD
router.get('/jornadas', programaController.getJornadas);

// Obtener estados desde BD
router.get('/estados', programaController.getEstados);

router.get('/estadoAprendices/estados', programaController.getEstadosAprendices);

module.exports = router;
