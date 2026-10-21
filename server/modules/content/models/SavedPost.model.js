const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SavedPost = sequelize.define('SavedPost', {
    save_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    post_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
  }, {
    tableName: 'saved_posts',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  SavedPost.associate = (models) => {
    SavedPost.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    SavedPost.belongsTo(models.Post, { foreignKey: 'post_id', as: 'post' });
  };

  return SavedPost;
};
