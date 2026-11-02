// Optional local-development fixture. Never seeds production or modifies other accounts.
const path = require('node:path');
const { createRequire } = require('node:module');
const serverRoot = path.resolve(__dirname, '../../server');
const serverRequire = createRequire(path.join(serverRoot, 'package.json'));

const demo = {
  accountId: 'frontend-auth-demo-account', userId: 'frontend-auth-demo-user',
  email: 'frontend.auth@example.test', username: 'frontend_auth_demo',
  password: 'FrontendDemo123!', name: 'Bạn thử nghiệm',
};

function localBackend() {
  serverRequire('dotenv').config({ path: path.join(serverRoot, '.env'), quiet: true });
  if (process.env.NODE_ENV === 'production'
    || !['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST)
    || String(process.env.DB_PORT) !== '5433'
    || process.env.DB_NAME !== 'matching_social_network') {
    throw new Error('Demo chỉ chạy với DB development matching_social_network trên localhost:5433.');
  }
  process.env.NODE_ENV = 'test'; // Suppress SQL/password-hash logs in this process only.
  return serverRequire('./utils/modelRegistry');
}

async function seedDemo() {
  const { sequelize, models } = localBackend();
  const bcrypt = serverRequire('bcryptjs');
  const { Op } = serverRequire('sequelize');
  try {
    await sequelize.transaction(async transaction => {
      let account = await models.Account.findOne({
        where: { [Op.or]: [{ account_id: demo.accountId }, { email: demo.email }, { username: demo.username }] }, transaction,
      });
      if (account && (account.account_id !== demo.accountId || account.email !== demo.email || account.username !== demo.username)) {
        throw new Error('Thông tin demo trùng tài khoản khác; dừng để không ghi đè.');
      }
      if (account) {
        if (!account.is_active || !account.is_email_verified || !await bcrypt.compare(demo.password, account.password_hash)) {
          throw new Error('Tài khoản demo đã thay đổi; không tự đặt lại mật khẩu/trạng thái.');
        }
      } else {
        account = await models.Account.create({
          account_id: demo.accountId, email: demo.email, username: demo.username,
          password_hash: await bcrypt.hash(demo.password, 12), role: 'USER',
          is_active: true, is_email_verified: true,
        }, { transaction });
      }
      const [user] = await models.User.findOrCreate({
        where: { account_id: account.account_id }, transaction,
        defaults: {
          user_id: demo.userId, full_name: demo.name,
          avatar_url: 'http://localhost:5173/brand.svg',
          bio: 'Tài khoản development dành riêng cho kiểm thử frontend.',
        },
      });
      await models.UserProfile.findOrCreate({
        where: { user_id: user.user_id }, transaction,
        defaults: { privacy_level: 'PRIVATE', interests: ['Âm nhạc', 'Đi dạo'] },
      });
    });
    console.log('Tài khoản demo local sẵn sàng:', demo.email);
  } finally {
    await sequelize.close();
  }
}

module.exports = { demo, localBackend, serverRequire };
if (require.main === module) {
  seedDemo().catch(error => { console.error(error.message); process.exitCode = 1; });
}
