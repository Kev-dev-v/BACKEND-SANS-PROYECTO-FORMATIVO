const multer = require('multer');
// Importa la librería multer, que se usa para manejar la carga de archivos en Node.js.

const path = require('path');
// Importa el módulo path para manejar rutas de archivos y directorios de forma multiplataforma.

const fs = require('fs');
// Importa el módulo fs (filesystem) para interactuar con el sistema de archivos, como crear carpetas o verificar existencia.

const uploadsDir = path.join(__dirname, '..', 'uploads');
// Define la ruta absoluta al directorio 'uploads', que estará una carpeta arriba del archivo actual.
// Esto es donde se almacenarán los archivos subidos.

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}
// Verifica si el directorio 'uploads' existe. Si no existe, lo crea de forma síncrona.
// Esto evita errores si se intenta guardar archivos en un directorio inexistente.

const storage = multer.diskStorage({
  // Configura el almacenamiento para multer usando disco (filesystem).

  destination: (req, file, cb) => {
    // Define la carpeta destino para guardar los archivos.
    // Aquí siempre será el directorio 'uploads'.
    cb(null, uploadsDir);
  },

  filename: (req, file, cb) => {
    // Define el nombre con el que se guardará el archivo.
    // Usa timestamp actual + guion + nombre original del archivo para evitar colisiones.
    const uniqueName = Date.now() + '-' + file.originalname;
    cb(null, uniqueName);
  }
});

const fileFilter = (req, file, cb) => {
  // Función para filtrar los archivos permitidos durante la subida.

  const ext = path.extname(file.originalname).toLowerCase();
  // Extrae la extensión del archivo en minúsculas para validación.

  if (ext !== '.xlsx' && ext !== '.xls') {
    // Solo permite archivos con extensión .xlsx o .xls (archivos Excel).
    // Si no es válido, devuelve un error a multer.
    return cb(new Error('Solo se permiten archivos Excel'));
  }
  // Si es válido, permite continuar con la carga.
  cb(null, true);
};

const upload = multer({
  // Configura el middleware multer con las opciones:
  storage,     // El almacenamiento configurado arriba.
  fileFilter,  // La función para validar tipo de archivo.
  limits: { fileSize: 5 * 1024 * 1024 } // Limita el tamaño máximo del archivo a 5 megabytes.
});

module.exports = upload;
// Exporta la configuración de multer para usarla en rutas o controladores donde se realice la carga de archivos.
