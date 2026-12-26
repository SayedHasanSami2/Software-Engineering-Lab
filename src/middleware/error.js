// Central error handler — mount AFTER all routes in app.js.
// Multer and async errors land here instead of crashing or returning HTML.
const errorHandler = (err, req, res, next) => {
    console.error(err);

    // Multer errors (file too large, rejected file type, etc.)
    if (err.name === "MulterError") {
        return res.status(400).json({ success: false, message: err.message });
    }

    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        success: false,
        message: statusCode === 500 ? "Internal server error" : err.message,
    });
};

module.exports = { errorHandler };
