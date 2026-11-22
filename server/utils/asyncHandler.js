/**
 * Wrapper cho async controller functions
 * Tự động catch errors và chuyển đến global error handler
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
