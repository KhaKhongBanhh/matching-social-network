const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SwipeInteraction = sequelize.define('SwipeInteraction', {
    swipe_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    swiper_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    swiped_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    direction: {
      type: DataTypes.ENUM('LEFT', 'RIGHT', 'SUPER'),
      allowNull: false,
    },
  }, {
    tableName: 'swipe_interactions',
    schema: 'dating',
    timestamps: true,
    underscored: true,
  });

  SwipeInteraction.associate = (models) => {
    SwipeInteraction.belongsTo(models.User, { foreignKey: 'swiper_id', as: 'swiper' });
    SwipeInteraction.belongsTo(models.User, { foreignKey: 'swiped_id', as: 'swiped' });
  };

  return SwipeInteraction;
};
