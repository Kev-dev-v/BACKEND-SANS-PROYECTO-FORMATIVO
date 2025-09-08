const express = require('express');
const router = express.Router();
const dashboardController = require('../../controllers/controllerDasboard/controllerDasboard');

// Ruta para estadísticas
router.get('/estadisticas', dashboardController.obtenerEstadisticas);

// Ruta para fichas en formación
router.get('/fichas', dashboardController.obtenerFichasEnFormacion);

// Ruta para programas de formación
router.get('/programas', dashboardController.obtenerProgramasFormacion);

module.exports = router;
