const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'src/uploads/'); // Rasmlar 'uploads' papkasiga tushadi
  },
  filename: (req, file, cb) => {
    // Fayl nomi: 16725345-rasm.jpg (unique bo'lishi uchun)
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage: storage });

module.exports = upload;