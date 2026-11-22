const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PostHashtag = sequelize.define('PostHashtag', {
    post_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      primaryKey: true,
    },
    hashtag_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
      primaryKey: true,
    },
  }, {
    tableName: 'post_hashtags',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  return PostHashtag;
};
