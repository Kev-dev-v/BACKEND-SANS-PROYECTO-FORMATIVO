const express = require("express");
const router = express.Router();

const {
  subirArchivo,
  crearPrograma,
  obtenerProgramas,
  descargarArchivo,
  deshabilitarPrograma,
  editarArchivoPrograma,
  editarProgramaCompleto 
} = require("../controllers/contollerProgramas/controllerProgramasF");

router.post("/programasdeFormacion", subirArchivo, crearPrograma);
router.get("/programasdeFormacion", obtenerProgramas);
router.get("/programasdeFormacion/:id/archivo", descargarArchivo);
router.put("/programasdeFormacion/:id/deshabilitar", deshabilitarPrograma);
router.put("/programasdeFormacion/:id/archivo", subirArchivo, editarArchivoPrograma);

router.put("/programasdeFormacion/:id", subirArchivo, editarProgramaCompleto);

module.exports = router;
