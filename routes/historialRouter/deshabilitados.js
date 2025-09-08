const express = require("express");
const {
  obtenerDeshabilitados,
  rehabilitarElemento,
} = require("../../controllers/controllerHistorial/deshabilitadosController");

const router = express.Router();

// Rutas
router.get("/", obtenerDeshabilitados);
router.put("/rehabilitar", rehabilitarElemento);

module.exports = router;
