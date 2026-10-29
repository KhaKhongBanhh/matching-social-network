const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const {
  listNotificationsValidator,
  updateSettingsValidator,
  registerDeviceTokenValidator,
  deviceTokenValidator,
} = require('../validators/notification.validator');

router.use(authenticate);

// ----- Route tĩnh phải đặt trước /:notificationId -----
router.get('/', listNotificationsValidator, validate, notificationController.getNotifications);
router.get('/unread-count', notificationController.getUnreadCount);
router.put('/read-all', notificationController.markAllAsRead);

router.get('/settings', notificationController.getSettings);
router.put('/settings', updateSettingsValidator, validate, notificationController.updateSettings);

router.post('/device-tokens', registerDeviceTokenValidator, validate, notificationController.registerDeviceToken);
router.delete('/device-tokens', deviceTokenValidator, validate, notificationController.removeDeviceToken);

// ----- Theo ID -----
router.put('/:notificationId/read', notificationController.markAsRead);
router.delete('/:notificationId', notificationController.deleteNotification);

module.exports = router;

