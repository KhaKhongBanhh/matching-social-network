const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AiTrainingRun = sequelize.define('AiTrainingRun', {
    run_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    model_version_id: { type: DataTypes.STRING(50), allowNull: false },
    dataset_id: { type: DataTypes.STRING(50), allowNull: true },
    status: {
      type: DataTypes.ENUM('PENDING', 'RUNNING', 'COMPLETED', 'FAILED'),
      defaultValue: 'PENDING',
    },
    started_at: { type: DataTypes.DATE, allowNull: true },
    ended_at: { type: DataTypes.DATE, allowNull: true },
    metrics: { type: DataTypes.JSONB, allowNull: true },
  }, {
    tableName: 'ai_training_runs',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  AiTrainingRun.associate = (models) => {
    AiTrainingRun.belongsTo(models.AiModelVersion, { foreignKey: 'model_version_id', as: 'modelVersion' });
    AiTrainingRun.belongsTo(models.AiDataset, { foreignKey: 'dataset_id', as: 'dataset' });
  };

  return AiTrainingRun;
};
