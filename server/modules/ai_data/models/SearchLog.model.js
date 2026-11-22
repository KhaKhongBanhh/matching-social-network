const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SearchLog = sequelize.define('SearchLog', {
    log_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: { type: DataTypes.STRING(50), allowNull: true },
    query: { type: DataTypes.TEXT, allowNull: false },
    result_count: { type: DataTypes.INTEGER, defaultValue: 0 },
  }, {
    tableName: 'search_logs',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  return SearchLog;
};
