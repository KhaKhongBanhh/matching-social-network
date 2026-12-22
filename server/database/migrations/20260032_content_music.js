'use strict';

module.exports = {
  async up(q, S) {
    await q.sequelize.transaction(async transaction => {
      await q.createTable({ schema: 'content', tableName: 'music_tracks' }, {
        track_id: { type: S.STRING(50), primaryKey: true, allowNull: false },
        title: { type: S.STRING(500), allowNull: false },
        artist: { type: S.STRING(500), allowNull: false },
        duration: { type: S.INTEGER, allowNull: false },
        image_url: { type: S.TEXT },
        source_url: { type: S.TEXT, allowNull: false },
        license_url: { type: S.TEXT, allowNull: false },
        checked_at: { type: S.DATE, allowNull: false },
      }, { transaction });
      for (const table of ['posts', 'stories']) {
        const target = { schema: 'content', tableName: table };
        await q.addColumn(target, 'music_track_id', { type: S.STRING(50), allowNull: true,
          references: { model: { schema: 'content', tableName: 'music_tracks' }, key: 'track_id' },
          onDelete: 'RESTRICT', onUpdate: 'CASCADE' }, { transaction });
        await q.addColumn(target, 'music_start', { type: S.INTEGER, allowNull: true }, { transaction });
        await q.addColumn(target, 'music_duration', { type: S.INTEGER, allowNull: true }, { transaction });
        await q.sequelize.query(`ALTER TABLE content.${table} ADD CONSTRAINT ${table}_music_bounds CHECK (
          (music_track_id IS NULL AND music_start IS NULL AND music_duration IS NULL) OR
          (music_track_id IS NOT NULL AND music_start IS NOT NULL AND music_start >= 0
           AND music_duration IS NOT NULL AND music_duration BETWEEN 5 AND 30))`, { transaction });
      }
    });
  },
  async down(q) {
    await q.sequelize.transaction(async transaction => {
      for (const table of ['posts', 'stories']) {
        await q.sequelize.query(`ALTER TABLE content.${table} DROP CONSTRAINT ${table}_music_bounds`, { transaction });
        for (const column of ['music_duration', 'music_start', 'music_track_id']) {
          await q.removeColumn({ schema: 'content', tableName: table }, column, { transaction });
        }
      }
      await q.dropTable({ schema: 'content', tableName: 'music_tracks' }, { transaction });
    });
  },
};
