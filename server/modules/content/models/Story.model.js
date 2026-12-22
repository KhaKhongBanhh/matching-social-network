const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Story = sequelize.define('Story', {
    story_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    media_url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    media_type: {
      type: DataTypes.ENUM('IMAGE', 'VIDEO'),
      allowNull: false,
    },
    caption: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    cleanup_retry_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    music_track_id: { type: DataTypes.STRING(50), allowNull: true },
    music_start: { type: DataTypes.INTEGER, allowNull: true },
    music_duration: { type: DataTypes.INTEGER, allowNull: true },
  }, {
    tableName: 'stories',
    schema: 'content',
    timestamps: true,
    underscored: true,
    indexes: [
      { name: 'idx_story_expiry', fields: ['expires_at', 'story_id'] },
      { name: 'idx_story_media_url', fields: ['media_url'] },
    ],
  });

  Story.associate = (models) => {
    Story.belongsTo(models.MusicTrack, { foreignKey: 'music_track_id', as: 'musicTrack' });
    Story.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Story.hasMany(models.StoryViewer, { foreignKey: 'story_id', as: 'viewers' });
  };

  return Story;
};
