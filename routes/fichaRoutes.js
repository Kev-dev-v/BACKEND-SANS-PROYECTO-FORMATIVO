const express = require('express');
// Importa Express para manejar rutas y middleware

const router = express.Router();
// Crea un enrutador de Express para definir rutas específicas relacionadas con fichas

const upload = require('../middlewares/upload');
// Importa el middleware 'upload' que gestiona la carga de archivos (probablemente con multer)

const fichaController = require('../controllers/fichaController');
// Importa el controlador que contiene la lógica para manejar las operaciones relacionadas con fichas

// Ruta GET para verificar si existe una ficha por su número específico
// Recibe el número de ficha como parámetro en la URL
router.get('/existe/:numero', fichaController.checkFichaExists);

// Ruta GET para obtener todas las fichas asociadas a un programa dado
// El ID del programa se recibe como parámetro en la URL
router.get('/fichas/programa/:idPrograma', fichaController.obtenerFichasPorPrograma);

// Ruta GET para obtener todas las fichas sin filtro alguno
router.get('/', fichaController.getAllFichas);

// Ruta POST para crear una ficha nueva y subir un archivo adjunto
// Usa el middleware 'upload.single' para procesar la carga de un solo archivo con campo 'archivo'
// Luego, pasa el control al método createFicha del controlador para crear la ficha
//Ruta para obtener las fichas por usuario
router.get('/usuario/:id', fichaController.obtenerFichasPorUsuario);

router.post('/asignar', fichaController.asignarFicha);

router.get('/todas', fichaController.obtenerTodasFichas);

// Ruta para crear ficha y cargar archivo
router.post('/', upload.single('archivo'), fichaController.createFicha);

// Ruta PUT para deshabilitar una ficha existente dado su ID
// El ID se recibe como parámetro en la URL
router.put('/:id/deshabilitar', fichaController.disableFicha);

// Ruta GET para obtener los niveles de los programas de formación
router.get('/niveles', fichaController.getNivelesPrograma);


// Exporta el enrutador para que pueda ser usado en la aplicación principal
module.exports = router;
