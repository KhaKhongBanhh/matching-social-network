const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AiDataset = sequelize.define('AiDataset', {
    dataset_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    type: { type: DataTypes.STRING(100), allowNull: true },
    record_count: { type: DataTypes.BIGINT, defaultValue: 0 },
  }, {
    tableName: 'ai_datasets',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  AiDataset.associate = (models) => {
    AiDataset.hasMany(models.AiTrainingRun, { foreignKey: 'dataset_id', as: 'trainingRuns' });
  };

  return AiDataset;
};
