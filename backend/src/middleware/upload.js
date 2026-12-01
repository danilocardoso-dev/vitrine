const multer = require('multer');
const { createError } = require('../utils/helpers');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function hasValidImageMagicBytes(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;

  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimetype === 'image/gif') {
    const sig = buffer.subarray(0, 6).toString('ascii');
    return sig === 'GIF87a' || sig === 'GIF89a';
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(createError(400, 'Formato de imagem inválido. Envie JPG, PNG, WEBP ou GIF.', 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});

function validateUploadedImages(files) {
  for (const file of files || []) {
    if (!hasValidImageMagicBytes(file.buffer, file.mimetype)) {
      throw createError(400, `O arquivo "${file.originalname}" não é uma imagem válida.`, 'INVALID_IMAGE_CONTENT');
    }
  }
}

module.exports = {
  upload,
  validateUploadedImages,
};
