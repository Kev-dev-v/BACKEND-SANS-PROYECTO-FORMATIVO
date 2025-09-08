const express = require('express');
const router = express.Router();
const opcionesEnum = require('../controllers/controllerDetallesFicha/controllerEditarAprendiz');

// Obtener estados desde BD
router.get('/', opcionesEnum.getEstadosEditar);
router.get('/documentos', opcionesEnum.getIdDocuments);
router.put('/aprendices/:id', opcionesEnum.updateAprendiz);


module.exports = router;

