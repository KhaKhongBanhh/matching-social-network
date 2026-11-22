const { sequelize } = require('./database');
const path = require('path');
const fs = require('fs');

const models = {};

// Danh sách tất cả modules
const moduleNames = [
  'account', 'auth', 'friend', 'content',
  'dating', 'conversation', 'notification',
  'advertisement', 'ai_data',
];

// Load tất cả model files từ mỗi module
moduleNames.forEach((moduleName) => {
  const modelsDir = path.join(__dirname, '..', 'modules', moduleName, 'models');

  if (fs.existsSync(modelsDir)) {
    fs.readdirSync(modelsDir)
      .filter((file) => file.endsWith('.model.js'))
      .forEach((file) => {
        const model = require(path.join(modelsDir, file))(sequelize);
        models[model.name] = model;
      });
  }
});

// Thiết lập associations
Object.values(models).forEach((model) => {
  if (model.associate) {
    model.associate(models);
  }
});

module.exports = { sequelize, models };
