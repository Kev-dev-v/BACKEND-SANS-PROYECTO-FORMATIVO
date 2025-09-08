// backend/utils/avatarGenerator.js
const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

function generarAvatarIniciales(nombre, apellido, rutaDestino) {
  const canvas = createCanvas(200, 200);
  const ctx = canvas.getContext('2d');

  // Usar color fijo
  const colorFijo = '#0a2d4e';
  ctx.fillStyle = colorFijo;
  ctx.fillRect(0, 0, 200, 200);

  ctx.fillStyle = '#ffffff'; // Texto blanco
  ctx.font = 'bold 80px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const iniciales = `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase();
  ctx.fillText(iniciales, 100, 100);

  const filename = `avatar_${Date.now()}.png`;
  const filePath = path.join(rutaDestino, filename);
  fs.writeFileSync(filePath, canvas.toBuffer('image/png'));

  return filename;
}

module.exports = generarAvatarIniciales;


