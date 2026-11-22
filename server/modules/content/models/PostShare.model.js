const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PostShare = sequelize.define('PostShare', {
    share_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    post_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'post_shares',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  PostShare.associate = (models) => {
    PostShare.belongsTo(models.Post, { foreignKey: 'post_id', as: 'post' });
    PostShare.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return PostShare;
};
