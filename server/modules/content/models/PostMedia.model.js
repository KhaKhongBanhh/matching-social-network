const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PostMedia = sequelize.define('PostMedia', {
    media_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    post_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('IMAGE', 'VIDEO'),
      allowNull: false,
    },
    order_index: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  }, {
    tableName: 'post_media',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  PostMedia.associate = (models) => {
    PostMedia.belongsTo(models.Post, { foreignKey: 'post_id', as: 'post' });
  };

  return PostMedia;
};
