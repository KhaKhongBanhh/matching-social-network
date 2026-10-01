// server/modules/ai_data/config/db.js
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize({
  dialect: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'matching_social_network',
  username: process.env.AI_DATA_DB_USER || 'postgres',
  password: process.env.AI_DATA_DB_PASS || 'postgres123',
  define: {
    timestamps: true,
    underscored: true,
    schema: 'ai_data',
  },
  logging: false,
});

module.exports = sequelize;
