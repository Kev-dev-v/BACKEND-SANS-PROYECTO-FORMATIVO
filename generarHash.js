const bcrypt = require('bcrypt');

async function generarHash() {
  const password = '093541';  // La contraseña que quieres hashear
  const saltRounds = 10;
  const hash = await bcrypt.hash(password, saltRounds);
  console.log('Hash generado:', hash);
}

generarHash();
