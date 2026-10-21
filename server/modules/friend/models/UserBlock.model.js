const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const UserBlock = sequelize.define('UserBlock', {
    block_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    blocker_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    blocked_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
  }, {
    tableName: 'user_blocks',
    schema: 'friend',
    timestamps: true,
    underscored: true,
  });

  UserBlock.associate = (models) => {
    UserBlock.belongsTo(models.User, { foreignKey: 'blocker_id', as: 'blocker' });
    UserBlock.belongsTo(models.User, { foreignKey: 'blocked_id', as: 'blocked' });
  };

  return UserBlock;
};
