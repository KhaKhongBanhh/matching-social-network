'use strict';

const taxonomy = require('../../dating/catalog/dating-v1.json');

// Ordered policy v1. The first eligible topic represents a single source action.
// Only exact aliases are considered. No article text or other metadata is used.
const allowed = {
  travel: ['travel', 'dulich', 'du_lich', 'dulịch'],
  photography: ['photography', 'nhiepanh', 'nhiếpảnh', 'chupanh', 'chụpảnh'],
  football: ['football', 'soccer', 'bongda', 'bóngđá'],
  running: ['running', 'chaybo', 'chạybộ'],
  badminton: ['badminton', 'caulong', 'cầulông'],
  music: ['music', 'amnhac', 'âmnhạc'],
  cooking: ['cooking', 'nauan', 'nấuăn'],
  reading: ['reading', 'docsach', 'đọcsách'],
  technology: ['technology', 'tech', 'congnghe', 'côngnghệ'],
  camping: ['camping', 'camtrai', 'cắmtrại'],
  trekking: ['trekking', 'hiking', 'leonui', 'leonúi'],
  nature: ['nature', 'thiennhien', 'thiênnhiên', 'outdoors', 'ngoaitroi', 'ngoàitrời'],
};

const knownIds = new Set(taxonomy.interest_groups.flatMap(group => group.tags.map(tag => tag.id)));
if (Object.keys(allowed).some(id => !knownIds.has(id))) throw new Error('Unknown Matching social topic ID');

function socialTopics(hashtags) {
  const names = new Set(hashtags.map(name => name.normalize('NFC').toLowerCase()));
  return Object.entries(allowed).filter(([, aliases]) => aliases.some(name => names.has(name))).map(([id]) => id);
}

module.exports = { socialTopics, taxonomyVersion: taxonomy.taxonomy_version };
