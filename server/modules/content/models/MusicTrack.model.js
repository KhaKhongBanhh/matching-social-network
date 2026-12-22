const { DataTypes: D } = require('sequelize');

module.exports = sequelize => sequelize.define('MusicTrack', {
  track_id: { type: D.STRING(50), primaryKey: true },
  title: { type: D.STRING(500), allowNull: false },
  artist: { type: D.STRING(500), allowNull: false },
  duration: { type: D.INTEGER, allowNull: false },
  image_url: D.TEXT,
  source_url: { type: D.TEXT, allowNull: false },
  license_url: { type: D.TEXT, allowNull: false },
  checked_at: { type: D.DATE, allowNull: false },
}, { schema: 'content', tableName: 'music_tracks', timestamps: false });
