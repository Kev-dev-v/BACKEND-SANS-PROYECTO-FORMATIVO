const crypto = require('crypto');

const ALGORITHM = 'aes-256-cbc';
const SECRET_KEY = crypto.createHash('sha256').update(String(process.env.SECRET_KEY || 'tu-clave-secreta')).digest(); // 32 bytes
const IV_LENGTH = 16;

// Encriptar
function encrypt(text) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, SECRET_KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  // Retorna IV y texto cifrado juntos
  return iv.toString('hex') + ':' + encrypted;
}

// Desencriptar
function decrypt(encryptedData) {
  const [ivHex, encryptedText] = encryptedData.split(':');
  if (!ivHex || !encryptedText) {
    throw new Error('Formato de texto cifrado inválido');
  }

  const iv = Buffer.from(ivHex, 'hex');
  if (iv.length !== IV_LENGTH) {
    throw new Error('Invalid IV length');
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, SECRET_KEY, iv);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

module.exports = { encrypt, decrypt };

