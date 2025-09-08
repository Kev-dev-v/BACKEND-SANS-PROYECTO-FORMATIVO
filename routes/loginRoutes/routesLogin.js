const express = require('express');
const router = express.Router();
const ControllerLogin = require('../../controllers/controllerLogin/controllerLogin');


router.post('/login', ControllerLogin.login);
router.post('/solicitar-recuperacion', ControllerLogin.solicitarRecuperacion);
router.post('/restablecer-contrasena/:token', ControllerLogin.restablecerContrasena);


module.exports = router;
