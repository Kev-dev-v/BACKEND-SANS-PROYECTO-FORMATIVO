
const express = require('express');
const router = express.Router();
const multer = require('multer');
const { cargarJuiciosEvaluativos } = require('../../controllers/controllerJuiciosEvaluativos/juiciosController');

const upload = multer({ dest: 'uploads/' });

router.post('/cargar', upload.single('archivo'), cargarJuiciosEvaluativos);

module.exports = router;
