const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const StoryViewer = sequelize.define('StoryViewer', {
    view_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    story_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    viewer_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    viewed_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    tableName: 'story_viewers',
    schema: 'content',
    timestamps: true,
    underscored: true,
    indexes: [{ name: 'uq_story_viewer', unique: true, fields: ['story_id', 'viewer_id'] }],
  });

  StoryViewer.associate = (models) => {
    StoryViewer.belongsTo(models.Story, { foreignKey: 'story_id', as: 'story' });
    StoryViewer.belongsTo(models.User, { foreignKey: 'viewer_id', as: 'viewer' });
  };

  return StoryViewer;
};
