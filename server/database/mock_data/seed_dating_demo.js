// Additive local UI fixtures. Keeps existing accounts, preferences and swipe history.
const path = require('node:path');
const fs = require('node:fs/promises');
const { randomBytes } = require('node:crypto');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
if (process.env.NODE_ENV === 'production'
  || !['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST)
  || String(process.env.DB_PORT) !== '5433'
  || process.env.DB_NAME !== 'matching_social_network') {
  throw new Error('Chỉ thêm dữ liệu mẫu vào DB development matching_social_network trên localhost:5433.');
}
process.env.NODE_ENV = 'test'; // Do not log SQL or password hashes.
const { sequelize, models } = require('../../utils/modelRegistry');
const bcrypt = require('bcryptjs');
const sharp = require('sharp');
const { Op } = require('sequelize');

const profiles = [
  ['Nguyễn Minh Anh', '2001-05-18', 'Thiết kế đồ họa', ['Cà phê', 'Nhiếp ảnh'], 'Mình thích những quán cà phê yên tĩnh và chụp lại những góc nhỏ của thành phố. Cuối tuần cùng đi dạo nhé?', '1494790108377-be9c29b29330'],
  ['Trần Khánh Linh', '1999-08-24', 'Marketing', ['Du lịch', 'Ẩm thực'], 'Một người mê khám phá món ngon và những chuyến đi ngắn. Đang tìm người cùng lên kế hoạch cho chuyến đi tiếp theo.', '1534528741775-53994a69daeb'],
  ['Lê Ngọc Hân', '2002-02-14', 'Giáo viên', ['Đọc sách', 'Âm nhạc'], 'Ngày thường dạy học, cuối tuần đọc sách và nghe acoustic. Mình quý những cuộc trò chuyện chân thành.', '1524504388940-b1c1722653e1'],
  ['Phạm Thảo Vy', '2000-09-06', 'Lập trình viên', ['Công nghệ', 'Chạy bộ'], 'Ban ngày viết code, chiều đi chạy. Thích một mối quan hệ bắt đầu từ tình bạn và những câu chuyện đời thường.', '1531123897727-8f129e1688ce'],
  ['Võ Hải Yến', '1998-04-11', 'Biên tập viên', ['Viết lách', 'Đi dạo'], 'Thích viết, ngắm hoàng hôn và nghe người khác kể chuyện. Bạn có một cuốn sách muốn giới thiệu cho mình không?', '1517841905240-472988babdf9'],
  ['Đặng Phương Nhi', '2003-06-21', 'Thiết kế nội thất', ['Nghệ thuật', 'Nấu ăn'], 'Yêu những không gian ấm áp và bữa cơm tự nấu. Muốn tìm người cùng chia sẻ những niềm vui nhỏ mỗi ngày.', '1488426862026-3ee34a7d66df'],
  ['Bùi Thanh Trúc', '1997-03-08', 'Quản lý sản phẩm', ['Leo núi', 'Du lịch'], 'Mình thích vận động và những chuyến đi gần thiên nhiên. Một buổi cà phê thoải mái là khởi đầu rất ổn.', '1544005313-94ddf0286df2'],
  ['Ngô Bảo Ngọc', '2001-07-16', 'Chuyên viên nhân sự', ['Yoga', 'Phim ảnh'], 'Một chút hướng nội, nhiều sự tò mò. Thích phim nhẹ nhàng, yoga và trò chuyện trực tiếp hơn nhắn tin dài.', '1508214751196-bcfd4ca60f91'],
  ['Dương Mai Chi', '1996-10-03', 'Kiến trúc sư', ['Kiến trúc', 'Nhiếp ảnh'], 'Hay đi bộ ngắm các tòa nhà cũ và tìm góc chụp mới. Mong gặp một người biết lắng nghe và có khiếu hài hước.', '1524250502761-1ac6f2e30d43'],
  ['Hoàng Tú Anh', '2000-01-27', 'Chuyên viên tài chính', ['Bơi lội', 'Cà phê'], 'Cân bằng công việc bằng bơi lội và cà phê với bạn bè. Tìm một người đồng hành tích cực, chân thành.', '1512316609839-ce289d3eba0a'],
  ['Đỗ Quỳnh Như', '1995-12-09', 'Chủ tiệm bánh', ['Làm bánh', 'Âm nhạc'], 'Tiệm bánh nhỏ, những bản nhạc cũ và một ngày thật chậm. Nếu thích bánh mới ra lò, chúng ta có điểm chung rồi.', '1526510747491-58f928ec870f'],
  ['Lý Gia Hân', '2002-11-02', 'Chuyên viên truyền thông', ['Thú cưng', 'Du lịch'], 'Mê mèo, thích biển và luôn sẵn sàng thử một món mới. Bắt đầu bằng một lời chào và cùng tìm hiểu nhau nhé.', '1516726817505-f5ed825624d8'],
].map(([name, birthDate, work, interests, bio, photo], index) => {
  const key = String(index + 1).padStart(2, '0');
  return {
    key, name, birthDate, work, interests, photo,
    bio: bio + '\n\nHồ sơ mẫu dùng để thử giao diện Hẹn hò; tên và thông tin là hư cấu.',
    accountId: 'dating-demo-account-' + key, userId: 'dating-demo-user-' + key,
    profileId: 'dating-demo-profile-' + key,
    email: 'dating.demo.' + key + '@example.test', username: 'dating_demo_' + key,
  };
});

async function downloadPhoto(photo) {
  const url = 'https://images.unsplash.com/photo-' + photo + '?auto=format&fit=crop&w=720&h=960&q=80';
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('Không tải được ảnh mẫu: HTTP ' + response.status);
  return sharp(Buffer.from(await response.arrayBuffer())).rotate()
    .resize(720, 960, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer();
}

async function seed() {
  const createdFiles = [];
  let committed = false;
  try {
    await sequelize.authenticate();
    // Use the exact existing seed identity; never attach likes to an arbitrary user.
    const viewer = await models.User.findByPk('usr-001');
    const viewerAccount = viewer && await models.Account.findByPk(viewer.account_id);
    if (!viewer || viewer.account_id !== 'acc-001' || viewerAccount?.username !== 'nguyenvannam') {
      throw new Error('Không tìm thấy đúng tài khoản Nam của bộ dữ liệu mẫu.');
    }
    const uploadRoot = path.resolve(__dirname, '../../uploads/dating');
    await fs.mkdir(uploadRoot, { recursive: true });
    let scenery;
    for (const profile of profiles) {
      for (let index = 0; index < 2; index++) {
        const filename = 'demo-' + profile.key + '-' + (index + 1) + '.jpg';
        const destination = path.join(uploadRoot, filename);
        try { await fs.access(destination); continue; } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
        const buffer = index === 0 ? await downloadPhoto(profile.photo)
          : scenery ?? (scenery = await downloadPhoto('1470770841072-f978cf4d019e'));
        await fs.writeFile(destination, buffer, { flag: 'wx' });
        createdFiles.push(destination);
      }
    }
    const password = process.env.DATING_DEMO_PASSWORD || 'DatingDemo-' + randomBytes(18).toString('base64url') + '!';
    const passwordHash = await bcrypt.hash(password, 12);
    let created = 0;
    const createdEmails = [];
    await sequelize.transaction(async transaction => {
      await sequelize.query("SELECT pg_advisory_xact_lock(hashtext('local-dating-demo-seed'))", { transaction });
      for (const profile of profiles) {
        const existing = await models.Account.findOne({ where: { [Op.or]: [
          { account_id: profile.accountId }, { email: profile.email }, { username: profile.username },
        ] }, transaction });
        if (existing) {
          if (existing.account_id !== profile.accountId || existing.email !== profile.email || existing.username !== profile.username) {
            throw new Error('Danh tính mẫu trùng tài khoản khác; dừng, không ghi đè.');
          }
          const user = await models.User.findOne({ where: { account_id: profile.accountId }, transaction });
          if (user?.user_id !== profile.userId) throw new Error('Danh tính user mẫu đã thay đổi; dừng.');
          continue; // Preserve all edits, hides, deletions, preferences and swipes on rerun.
        }
        await models.Account.create({
          account_id: profile.accountId, username: profile.username, email: profile.email,
          password_hash: passwordHash, role: 'USER', is_active: true, is_email_verified: true,
        }, { transaction });
        await models.User.create({
          user_id: profile.userId, account_id: profile.accountId, full_name: profile.name,
          date_of_birth: profile.birthDate, gender: 'FEMALE', location: 'TP. Hồ Chí Minh',
          bio: profile.bio,
        }, { transaction });
        await models.UserProfile.create({
          user_id: profile.userId, work: profile.work, interests: profile.interests,
          relationship_status: 'Độc thân', privacy_level: 'PUBLIC',
        }, { transaction });
        await models.DatingProfile.create({
          dating_profile_id: profile.profileId, user_id: profile.userId,
          bio: profile.bio, is_active: true, region_code: '79',
        }, { transaction });
        await models.DatingPreference.create({
          dating_profile_id: profile.profileId, min_age: 20, max_age: 44,
          preferred_gender: 'MALE', max_distance_km: 100, distance_filter_enabled: false,
        }, { transaction });
        await models.DatingMedia.bulkCreate([0, 1].map(index => ({
          media_id: 'dating-demo-media-' + profile.key + '-' + (index + 1),
          dating_profile_id: profile.profileId, type: 'IMAGE', is_primary: index === 0,
          url: '/uploads/dating/demo-' + profile.key + '-' + (index + 1) + '.jpg',
        })), { transaction });
        if (Number(profile.key) <= 3) await models.SwipeInteraction.create({
          swiper_id: profile.userId, swiped_id: viewer.user_id,
          direction: profile.key === '03' ? 'SUPER' : 'RIGHT',
        }, { transaction });
        created++;
        createdEmails.push(profile.email);
      }
    });
    committed = true;
    console.log('Đã thêm ' + created + ' tài khoản; tổng bộ mẫu: 12 hồ sơ, mỗi hồ sơ 2 ảnh.');
    if (created) {
      console.log('Đăng nhập mẫu (chỉ lưu mật khẩu này ở nơi riêng): ' + createdEmails[0]);
      console.log('Mật khẩu cho các tài khoản vừa tạo: ' + password);
    }
    console.log('Nam có thể xem Khám phá và 3 lượt thích đến; script không thích thay Nam.');
  } finally {
    if (!committed) await Promise.all(createdFiles.map(filename => fs.unlink(filename)));
    await sequelize.close();
  }
}

seed().catch(error => { console.error(error.message); process.exitCode = 1; });
