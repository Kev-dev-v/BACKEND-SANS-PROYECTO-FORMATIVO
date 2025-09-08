const { encrypt } = require('./routes/usuarios/utils/encryption');

const contrasenaPlana = '12345';
const contrasenaEncriptada = encrypt(contrasenaPlana);

console.log('Contraseña cifrada:', contrasenaEncriptada);
