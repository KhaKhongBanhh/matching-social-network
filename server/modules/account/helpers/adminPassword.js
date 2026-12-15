'use strict';

module.exports = password => typeof password === 'string' &&
  password.trim().length >= 14 && Buffer.byteLength(password) <= 72 && !/[\x00-\x1f\x7f]/.test(password);
