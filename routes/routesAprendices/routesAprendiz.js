const express = require('express');
const router = express.Router();
const controlerAprendiz = require('../../controllers/aprendicesController/aprendizController');


// Ruta para crear una observación
router.post('/observacionesAprendiz', controlerAprendiz.crearObservacionAprendiz);

// Primero rutas más específicas
router.get('/observaciones/:aprendiz_id', controlerAprendiz.obtenerObservacionesPorAprendiz);

// Luego las rutas más generales
router.get('/:id', controlerAprendiz.obtenerAprendizPorId);


module.exports = router;
