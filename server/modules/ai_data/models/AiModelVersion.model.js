const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AiModelVersion = sequelize.define('AiModelVersion', {
    model_version_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    model_name: { type: DataTypes.STRING(100), allowNull: false },
    version: { type: DataTypes.STRING(50), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    status: {
      type: DataTypes.ENUM('TRAINING', 'READY', 'DEPRECATED'),
      defaultValue: 'TRAINING',
    },
  }, {
    tableName: 'ai_model_versions',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  AiModelVersion.associate = (models) => {
    AiModelVersion.hasMany(models.AiTrainingRun, { foreignKey: 'model_version_id', as: 'trainingRuns' });
  };

  return AiModelVersion;
};
