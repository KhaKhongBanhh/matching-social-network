const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TrustScore = sequelize.define('TrustScore', {
    score_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    score: { type: DataTypes.FLOAT, defaultValue: 100.0 },
    level: {
      type: DataTypes.ENUM('HIGH', 'MEDIUM', 'LOW', 'BANNED'),
      defaultValue: 'HIGH',
    },
  }, {
    tableName: 'trust_scores',
    schema: 'ai_data',
    timestamps: true,
    underscored: true,
  });

  TrustScore.associate = (models) => {
    TrustScore.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return TrustScore;
};
