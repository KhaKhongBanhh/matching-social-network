const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Friendship = sequelize.define('Friendship', {
    friendship_id: {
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
  }, {
    tableName: 'friendships',
    schema: 'friend',
    timestamps: true,
    underscored: true,
  });

  Friendship.associate = (models) => {
    Friendship.belongsTo(models.User, { foreignKey: 'user_id_1', as: 'user1' });
    Friendship.belongsTo(models.User, { foreignKey: 'user_id_2', as: 'user2' });
  };

  return Friendship;
};
