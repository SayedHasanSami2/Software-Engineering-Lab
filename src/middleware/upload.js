const multer = require("multer");
const path = require("path");

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, "uploads/"),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `ev-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
});

// extension -> accepted MIME types
const ALLOWED_TYPES = {
    ".jpg": ["image/jpeg"], ".jpeg": ["image/jpeg"], ".png": ["image/png"],
    ".webp": ["image/webp"], ".pdf": ["application/pdf"],
    ".mp4": ["video/mp4"], ".mov": ["video/quicktime"], ".webm": ["video/webm"],
    ".ogg": ["audio/ogg", "audio/opus"], ".mp3": ["audio/mpeg"],
    ".wav": ["audio/wav", "audio/x-wav"], ".m4a": ["audio/mp4", "audio/x-m4a", "audio/m4a"],
};

const reject = (msg) => {
    const err = new Error(msg);
    err.statusCode = 400;
    return err;
};

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const mimes = ALLOWED_TYPES[ext];
        if (!mimes) {
            return cb(reject(`File type not allowed: '${ext || file.originalname}'. Allowed: images, pdf, audio, video`));
        }
        if (!mimes.includes(file.mimetype)) {
            return cb(reject(`MIME type '${file.mimetype}' does not match extension '${ext}'`));
        }
        cb(null, true);
    },
});

module.exports = upload;
