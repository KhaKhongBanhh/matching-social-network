const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const DatingMatch = sequelize.define('DatingMatch', {
    match_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id_1: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    user_id_2: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    matched_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    tableName: 'dating_matches',
    schema: 'dating',
    timestamps: true,
    underscored: true,
  });

  DatingMatch.associate = (models) => {
    DatingMatch.belongsTo(models.User, { foreignKey: 'user_id_1', as: 'user1' });
    DatingMatch.belongsTo(models.User, { foreignKey: 'user_id_2', as: 'user2' });
  };

  return DatingMatch;
};
