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
  }, {
    tableName: 'stories',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  Story.associate = (models) => {
    Story.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Story.hasMany(models.StoryViewer, { foreignKey: 'story_id', as: 'viewers' });
  };

  return Story;
};
