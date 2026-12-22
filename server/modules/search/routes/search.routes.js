const express = require('express');
const { query } = require('express-validator');
const router = express.Router();
const searchController = require('../controllers/search.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const {
  searchValidator,
  searchTypeValidator,
  paginationValidator,
} = require('../validators/search.validator');

// ===== PROTECTED ROUTES (tất cả đều cần đăng nhập) =====
router.use(authenticate);

// ----- Lịch sử tìm kiếm (đặt trước các route có query params) -----
router.get('/history', searchController.getSearchHistory);
router.delete('/history', searchController.clearSearchHistory);
router.delete('/history/:logId', searchController.deleteSearchLog);

// ----- Tìm kiếm theo loại -----
router.get('/users', searchValidator, paginationValidator, query('suggest').optional().isString().equals('1'), validate, searchController.searchUsers);
router.get('/posts', searchValidator, paginationValidator, validate, searchController.searchPosts);
router.get('/hashtags', searchValidator, validate, searchController.searchHashtags);

// ----- Tìm kiếm tổng hợp (đặt cuối vì là root /) -----
router.get('/', searchValidator, searchTypeValidator, paginationValidator, validate, searchController.search);

module.exports = router;
