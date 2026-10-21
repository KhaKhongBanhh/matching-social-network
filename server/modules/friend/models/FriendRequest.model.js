const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const FriendRequest = sequelize.define('FriendRequest', {
    request_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    sender_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    receiver_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'),
      defaultValue: 'PENDING',
      allowNull: false,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'friend_requests',
    schema: 'friend',
    timestamps: true,
    underscored: true,
  });

  FriendRequest.associate = (models) => {
    FriendRequest.belongsTo(models.User, { foreignKey: 'sender_id', as: 'sender' });
    FriendRequest.belongsTo(models.User, { foreignKey: 'receiver_id', as: 'receiver' });
  };

  return FriendRequest;
};
