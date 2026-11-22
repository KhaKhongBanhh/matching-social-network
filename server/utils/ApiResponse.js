class ApiResponse {
  /**
   * Response thành công
   * @param {object} res - Express response object
   * @param {number} statusCode - HTTP status code (200, 201,...)
   * @param {string} message - Thông báo
   * @param {object} data - Dữ liệu trả về
   * @param {object} meta - Metadata (pagination info,...)
   */
  static success(res, statusCode = 200, message = 'Success', data = null, meta = null) {
    const response = { success: true, message };
    if (data !== null) response.data = data;
    if (meta !== null) response.meta = meta;
    return res.status(statusCode).json(response);
  }

  /**
   * Response lỗi
   */
  static error(res, statusCode = 500, message = 'Internal Server Error', errors = null) {
    const response = { success: false, message };
    if (errors !== null) response.errors = errors;
    return res.status(statusCode).json(response);
  }
}

module.exports = ApiResponse;
