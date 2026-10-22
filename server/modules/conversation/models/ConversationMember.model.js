const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ConversationMember = sequelize.define('ConversationMember', {
    member_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    conversation_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('ADMIN', 'MEMBER'),
      defaultValue: 'MEMBER',
    },
    joined_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    cleared_at: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
  }, {
    tableName: 'conversation_members',
    schema: 'conversation',
    timestamps: true,
    underscored: true,
  });

  ConversationMember.associate = (models) => {
    ConversationMember.belongsTo(models.Conversation, { foreignKey: 'conversation_id', as: 'conversation' });
    ConversationMember.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  return ConversationMember;
};
