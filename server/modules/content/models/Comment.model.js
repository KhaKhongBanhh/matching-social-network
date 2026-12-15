const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Comment = sequelize.define('Comment', {
    comment_id: {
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
    parent_comment_id: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  }, {
    tableName: 'comments',
    ...require('../helpers/removalScope').visibilityOptions(true),
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  Comment.associate = (models) => {
    Comment.belongsTo(models.Post, { foreignKey: 'post_id', as: 'post' });
    Comment.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Comment.belongsTo(models.Comment, { foreignKey: 'parent_comment_id', as: 'parent' });
    Comment.hasMany(models.Comment, { foreignKey: 'parent_comment_id', as: 'replies' });
    Comment.hasMany(models.CommentLike, { foreignKey: 'comment_id', as: 'likes' });
  };

  return Comment;
};
