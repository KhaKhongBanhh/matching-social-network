const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const CommentLike = sequelize.define('CommentLike', {
    like_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    comment_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
  }, {
    tableName: 'comment_likes',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  CommentLike.associate = (models) => {
    CommentLike.belongsTo(models.Comment, { foreignKey: 'comment_id', as: 'comment' });
    CommentLike.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return CommentLike;
};
