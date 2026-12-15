const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserReport = sequelize.define('UserReport', {
    report_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    reviewed_by: DataTypes.STRING(50),
    reviewed_at: DataTypes.DATE,
    resolution_reason: DataTypes.TEXT,
    reporter_id: { type: DataTypes.STRING(50), allowNull: false },
    reported_id: { type: DataTypes.STRING(50), allowNull: true },
    content_type: { type: DataTypes.STRING(50), allowNull: true },
    content_id: { type: DataTypes.STRING(50), allowNull: true },
    category_id: { type: DataTypes.STRING(50), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM('PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED'),
      defaultValue: 'PENDING',
    },
  }, {
    tableName: 'user_reports',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  UserReport.associate = (models) => {
    UserReport.belongsTo(models.Account, { as: 'reviewer', foreignKey: 'reviewed_by' });
    UserReport.belongsTo(models.ReportCategory, { foreignKey: 'category_id', as: 'category' });
    UserReport.hasMany(models.AppealRequest, { foreignKey: 'report_id', as: 'appeals' });
  };

  return UserReport;
};
