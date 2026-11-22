const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Hashtag = sequelize.define('Hashtag', {
    hashtag_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    post_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  }, {
    tableName: 'hashtags',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  Hashtag.associate = (models) => {
    Hashtag.belongsToMany(models.Post, {
      through: models.PostHashtag,
      foreignKey: 'hashtag_id',
      otherKey: 'post_id',
      as: 'posts',
    });
  };

  return Hashtag;
};
