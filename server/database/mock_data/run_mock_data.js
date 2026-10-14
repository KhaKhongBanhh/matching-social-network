/**
 * ============================================================
 * MOCK DATA RUNNER - Matching Social Network
 * ============================================================
 * Chạy file này để INSERT toàn bộ mock data vào PostgreSQL
 *
 * Cách dùng:
 *   node database/mock_data/run_mock_data.js
 *
 * Yêu cầu:
 *   - PostgreSQL đang chạy (Docker container msn_postgres)
 *   - Migrations đã được chạy: npx sequelize-cli db:migrate
 *   - File .env đã cấu hình đúng
 * ============================================================
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

// ─── Cấu hình kết nối ───────────────────────────────────────
const DB_CONFIG = {
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5433'),
  database: process.env.DB_NAME     || 'matching_social_network',
  user:     process.env.ACCOUNT_DB_USER || 'postgres',
  password: process.env.ACCOUNT_DB_PASS || 'postgres123',
};

// ─── Danh sách file mock data theo thứ tự ───────────────────
const MOCK_FILES = [
  '01_account_mock.sql',
  '02_auth_friend_mock.sql',
  '03_content_mock.sql',
  '04_dating_mock.sql',
  '05_conversation_mock.sql',
  '06_notification_ads_ai_mock.sql',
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

// ─── Main runner ─────────────────────────────────────────────
async function runMockData() {
  log('\n╔══════════════════════════════════════════════════╗', colors.cyan);
  log('║         MATCHING SOCIAL NETWORK - MOCK DATA      ║', colors.cyan);
  log('║                  Chạy INSERT data                ║', colors.cyan);
  log('╚══════════════════════════════════════════════════╝\n', colors.cyan);

  log(`📡 Kết nối tới: ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}`, colors.yellow);

  const client = new Client(DB_CONFIG);

  try {
    await client.connect();
    log('✅ Kết nối PostgreSQL thành công!\n', colors.green);

    // Chạy từng file SQL
    for (const fileName of MOCK_FILES) {
      const filePath = path.join(__dirname, fileName);

      if (!fs.existsSync(filePath)) {
        log(`⚠️  Bỏ qua (không tìm thấy file): ${fileName}`, colors.yellow);
        continue;
      }

      log(`📂 Đang chạy: ${fileName}`, colors.cyan);

      const sql = fs.readFileSync(filePath, 'utf8');

      // Tách các câu SQL riêng lẻ và chạy trong transaction
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('COMMIT');
        log(`   ✅ Thành công: ${fileName}`, colors.green);
      } catch (err) {
        await client.query('ROLLBACK');
        log(`   ❌ Lỗi khi chạy ${fileName}:`, colors.red);
        log(`   ${err.message}`, colors.red);
        throw err;
      }
    }

    log('\n╔══════════════════════════════════════════════════╗', colors.green);
    log('║         ✅ HOÀN THÀNH NHẬP MOCK DATA!            ║', colors.green);
    log('╚══════════════════════════════════════════════════╝', colors.green);

    // Thống kê số lượng records
    log('\n📊 Thống kê số lượng records đã nhập:', colors.cyan);
    const tables = [
      { schema: 'account',      table: 'accounts' },
      { schema: 'account',      table: 'users' },
      { schema: 'account',      table: 'user_profiles' },
      { schema: 'auth',         table: 'refresh_tokens' },
      { schema: 'friend',       table: 'friendships' },
      { schema: 'content',      table: 'posts' },
      { schema: 'content',      table: 'comments' },
      { schema: 'dating',       table: 'dating_profiles' },
      { schema: 'dating',       table: 'dating_matches' },
      { schema: 'conversation', table: 'conversations' },
      { schema: 'conversation', table: 'messages' },
      { schema: 'notification', table: 'notifications' },
      { schema: 'advertisement',table: 'advertisements' },
      { schema: 'ai_data',      table: 'trust_scores' },
      { schema: 'ai_data',      table: 'user_reports' },
    ];

    for (const { schema, table } of tables) {
      try {
        const res = await client.query(`SELECT COUNT(*) as cnt FROM "${schema}"."${table}"`);
        const cnt = res.rows[0].cnt;
        log(`   ${schema}.${table}: ${cnt} records`, colors.yellow);
      } catch (_) {
        log(`   ${schema}.${table}: (chưa tồn tại)`, colors.red);
      }
    }

  } catch (err) {
    log('\n❌ THẤT BẠI! Lỗi chi tiết:', colors.red);
    log(err.message, colors.red);
    if (err.detail) log(`Detail: ${err.detail}`, colors.red);
    log('\n💡 Kiểm tra:', colors.yellow);
    log('   1. Docker container msn_postgres đang chạy?', colors.yellow);
    log('   2. Migrations đã chạy xong chưa? (npx sequelize-cli db:migrate)', colors.yellow);
    log('   3. Mock data đã tồn tại chưa? Nếu rồi hãy xóa trước: node run_clear_mock.js', colors.yellow);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMockData();
