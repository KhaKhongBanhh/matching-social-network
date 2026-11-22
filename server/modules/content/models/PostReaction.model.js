const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PostReaction = sequelize.define('PostReaction', {
    reaction_id: {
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
    type: {
      type: DataTypes.ENUM('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY'),
      allowNull: false,
    },
  }, {
    tableName: 'post_reactions',
    schema: 'content',
    timestamps: true,
    underscored: true,
  });

  PostReaction.associate = (models) => {
    PostReaction.belongsTo(models.Post, { foreignKey: 'post_id', as: 'post' });
    PostReaction.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return PostReaction;
};
