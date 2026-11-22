const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ReportCategory = sequelize.define('ReportCategory', {
    category_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    description: { type: DataTypes.TEXT, allowNull: true },
  }, {
    tableName: 'report_categories',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  ReportCategory.associate = (models) => {
    ReportCategory.hasMany(models.UserReport, { foreignKey: 'category_id', as: 'reports' });
  };

  return ReportCategory;
};
