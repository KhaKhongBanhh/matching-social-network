const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Post = sequelize.define('Post', {
    post_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    visibility: {
      type: DataTypes.ENUM('PUBLIC', 'FRIENDS', 'PRIVATE'),
      defaultValue: 'PUBLIC',
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    music_track_id: { type: DataTypes.STRING(50), allowNull: true },
    music_start: { type: DataTypes.INTEGER, allowNull: true },
    music_duration: { type: DataTypes.INTEGER, allowNull: true },
  }, {
    tableName: 'posts',
    ...require('../helpers/removalScope').visibilityOptions(),
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  Post.associate = (models) => {
    Post.belongsTo(models.MusicTrack, { foreignKey: 'music_track_id', as: 'musicTrack' });
    Post.belongsTo(models.User, { foreignKey: 'user_id', as: 'author' });
    Post.hasMany(models.PostMedia, { foreignKey: 'post_id', as: 'media' });
    Post.hasMany(models.PostReaction, { foreignKey: 'post_id', as: 'reactions' });
    Post.hasMany(models.Comment, { foreignKey: 'post_id', as: 'comments' });
    Post.hasMany(models.SavedPost, { foreignKey: 'post_id', as: 'saves' });
    Post.hasMany(models.PostShare, { foreignKey: 'post_id', as: 'shares' });
    Post.belongsToMany(models.Hashtag, {
      through: models.PostHashtag,
      foreignKey: 'post_id',
      otherKey: 'hashtag_id',
      as: 'hashtags',
    });
  };

  return Post;
};
