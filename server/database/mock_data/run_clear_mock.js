/**
 * ============================================================
 * MOCK DATA CLEANER - Matching Social Network
 * ============================================================
 * Chạy file này để XÓA toàn bộ mock data khỏi PostgreSQL
 * (DELETE theo từng bảng theo đúng thứ tự FK dependency)
 *
 * Cách dùng:
 *   node database/mock_data/run_clear_mock.js
 *
 * ⚠️  CẢNH BÁO: Script này sẽ XÓA TẤT CẢ DỮ LIỆU trong các bảng!
 * ============================================================
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const { Client } = require('pg');

// ─── Cấu hình kết nối ───────────────────────────────────────
const DB_CONFIG = {
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5433'),
  database: process.env.DB_NAME     || 'matching_social_network',
  user:     process.env.ACCOUNT_DB_USER || 'postgres',
  password: process.env.ACCOUNT_DB_PASS || 'postgres123',
};

// ─── Danh sách bảng cần xóa (theo thứ tự FK - con trước cha) ─
const TABLES_TO_CLEAR = [
  // AI Data schema
  { schema: 'ai_data', table: 'appeal_requests' },
  { schema: 'ai_data', table: 'user_reports' },
  { schema: 'ai_data', table: 'trust_score_logs' },
  { schema: 'ai_data', table: 'trust_scores' },
  { schema: 'ai_data', table: 'search_logs' },
  { schema: 'ai_data', table: 'user_behavior_logs' },
  { schema: 'ai_data', table: 'recommendation_logs' },
  { schema: 'ai_data', table: 'recommendation_caches' },
  { schema: 'ai_data', table: 'sentiment_analysis_logs' },
  { schema: 'ai_data', table: 'ai_censorship_logs' },
  { schema: 'ai_data', table: 'ai_training_runs' },
  { schema: 'ai_data', table: 'ai_model_versions' },
  { schema: 'ai_data', table: 'ai_datasets' },
  { schema: 'ai_data', table: 'report_categories' },
  // Advertisement schema
  { schema: 'advertisement', table: 'advertisement_impressions' },
  { schema: 'advertisement', table: 'advertisement_stats' },
  { schema: 'advertisement', table: 'advertisement_targeting' },
  { schema: 'advertisement', table: 'advertisements' },
  // Notification schema
  { schema: 'notification', table: 'notification_delivery_logs' },
  { schema: 'notification', table: 'user_device_tokens' },
  { schema: 'notification', table: 'user_notification_settings' },
  { schema: 'notification', table: 'notifications' },
  // Conversation schema
  { schema: 'conversation', table: 'call_participants' },
  { schema: 'conversation', table: 'call_logs' },
  { schema: 'conversation', table: 'message_attachments' },
  { schema: 'conversation', table: 'message_read_receipts' },
  { schema: 'conversation', table: 'messages' },
  { schema: 'conversation', table: 'conversation_members' },
  { schema: 'conversation', table: 'conversations' },
  // Dating schema
  { schema: 'dating', table: 'dating_matches' },
  { schema: 'dating', table: 'swipe_interactions' },
  { schema: 'dating', table: 'dating_preferences' },
  { schema: 'dating', table: 'dating_media' },
  { schema: 'dating', table: 'dating_profiles' },
  // Content schema
  { schema: 'content', table: 'post_shares' },
  { schema: 'content', table: 'story_viewers' },
  { schema: 'content', table: 'stories' },
  { schema: 'content', table: 'saved_posts' },
  { schema: 'content', table: 'post_hashtags' },
  { schema: 'content', table: 'hashtags' },
  { schema: 'content', table: 'comment_likes' },
  { schema: 'content', table: 'comments' },
  { schema: 'content', table: 'post_reactions' },
  { schema: 'content', table: 'post_media' },
  { schema: 'content', table: 'posts' },
  // Friend schema
  { schema: 'friend', table: 'user_blocks' },
  { schema: 'friend', table: 'friendships' },
  { schema: 'friend', table: 'friend_requests' },
  // Auth schema
  { schema: 'auth', table: 'oauth_providers' },
  { schema: 'auth', table: 'refresh_tokens' },
  // Account schema (PHẢI xóa cuối vì nhiều schema FK về account)
  { schema: 'account', table: 'admin_profiles' },
  { schema: 'account', table: 'user_verifications' },
  { schema: 'account', table: 'user_profiles' },
  { schema: 'account', table: 'users' },
  { schema: 'account', table: 'accounts' },
];

// ─── Màu sắc log ────────────────────────────────────────────
const colors = {
  reset:  '\x1b[0m',
  green:  '\x1b[32m',
  red:    '\x1b[31m',
  yellow: '\x1b[33m',
  cyan:   '\x1b[36m',
  bold:   '\x1b[1m',
};

function log(msg, color = colors.reset) {
  console.log(`${color}${msg}${colors.reset}`);
}

// ─── Xác nhận trước khi xóa ─────────────────────────────────
async function confirmClear() {
  return new Promise((resolve) => {
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout
    });
    readline.question(
      `${colors.red}${colors.bold}⚠️  Bạn có chắc muốn XÓA TOÀN BỘ mock data không? (gõ "yes" để xác nhận): ${colors.reset}`,
      (answer) => {
        readline.close();
        resolve(answer.trim().toLowerCase() === 'yes');
      }
    );
  });
}

// ─── Main cleaner ─────────────────────────────────────────────
async function clearMockData() {
  log('\n╔══════════════════════════════════════════════════╗', colors.red);
  log('║         MATCHING SOCIAL NETWORK - CLEAR DATA     ║', colors.red);
  log('║            ⚠️  XÓA TOÀN BỘ MOCK DATA             ║', colors.red);
  log('╚══════════════════════════════════════════════════╝\n', colors.red);

  // Hỏi xác nhận
  const confirmed = await confirmClear();
  if (!confirmed) {
    log('\n❌ Đã hủy. Không có dữ liệu nào bị xóa.', colors.yellow);
    return;
  }

  log(`\n📡 Kết nối tới: ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}`, colors.yellow);

  const client = new Client(DB_CONFIG);

  try {
    await client.connect();
    log('✅ Kết nối PostgreSQL thành công!\n', colors.green);

    log('🗑️  Bắt đầu xóa dữ liệu...\n', colors.cyan);

    await client.query('BEGIN');

    let totalDeleted = 0;

    for (const { schema, table } of TABLES_TO_CLEAR) {
      try {
        const res = await client.query(`DELETE FROM "${schema}"."${table}"`);
        const count = res.rowCount || 0;
        totalDeleted += count;
        if (count > 0) {
          log(`   🗑️  ${schema}.${table}: xóa ${count} records`, colors.yellow);
        } else {
          log(`   ⬜ ${schema}.${table}: không có data`, colors.reset);
        }
      } catch (err) {
        // Bảng không tồn tại thì bỏ qua
        if (err.code === '42P01') {
          log(`   ⚠️  ${schema}.${table}: bảng chưa tồn tại, bỏ qua`, colors.yellow);
        } else {
          throw err;
        }
      }
    }

    await client.query('COMMIT');

    log('\n╔══════════════════════════════════════════════════╗', colors.green);
    log(`║   ✅ ĐÃ XÓA XONG! Tổng cộng: ${totalDeleted} records đã xóa   ║`, colors.green);
    log('╚══════════════════════════════════════════════════╝', colors.green);
    log('\n💡 Để nhập lại mock data, chạy:', colors.cyan);
    log('   node database/mock_data/run_mock_data.js\n', colors.cyan);

  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    log('\n❌ THẤT BẠI! Lỗi chi tiết:', colors.red);
    log(err.message, colors.red);
    if (err.detail) log(`Detail: ${err.detail}`, colors.red);
    process.exit(1);
  } finally {
    await client.end();
  }
}

clearMockData();
