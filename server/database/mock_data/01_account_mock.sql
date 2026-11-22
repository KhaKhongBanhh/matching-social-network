-- ============================================================
-- MOCK DATA: Schema ACCOUNT
-- Mô tả: Dữ liệu mẫu cho hệ thống tài khoản người dùng Việt Nam
-- Ghi chú: password_hash = bcrypt của 'password123'
-- ============================================================

-- ─────────────────────────────────────────────
-- 1. BẢNG: account.accounts (20 user + 2 admin)
-- ─────────────────────────────────────────────
INSERT INTO account.accounts (account_id, username, email, password_hash, role, is_email_verified, is_active, created_at, updated_at) VALUES
-- Users thông thường
('acc-001', 'nguyenvannam',    'nguyenvannam@gmail.com',    '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '180 days', NOW() - INTERVAL '1 day'),
('acc-002', 'tranthihoa',      'tranthihoa@gmail.com',      '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '175 days', NOW() - INTERVAL '2 days'),
('acc-003', 'lehoanganh',      'lehoanganh@gmail.com',      '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('acc-004', 'phamthimai',      'phamthimai@yahoo.com',      '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '165 days', NOW() - INTERVAL '3 days'),
('acc-005', 'doanminhtuan',    'doanminhtuan@gmail.com',    '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('acc-006', 'vothilanhuong',   'vothilanhuong@gmail.com',   '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '155 days', NOW() - INTERVAL '5 days'),
('acc-007', 'buiminhduc',      'buiminhduc@gmail.com',      '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', false, true,  NOW() - INTERVAL '150 days', NOW() - INTERVAL '2 days'),
('acc-008', 'ngothikimloan',   'ngothikimloan@gmail.com',   '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '145 days', NOW() - INTERVAL '1 day'),
('acc-009', 'hoangductrung',   'hoangductrung@gmail.com',   '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '140 days', NOW() - INTERVAL '4 days'),
('acc-010', 'dinhthuphuong',   'dinhthuphuong@gmail.com',   '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('acc-011', 'tranquocbao',     'tranquocbao@gmail.com',     '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '130 days', NOW() - INTERVAL '2 days'),
('acc-012', 'nguyenthiyen',    'nguyenthiyen@hotmail.com',  '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('acc-013', 'lyvanphuoc',      'lyvanphuoc@gmail.com',      '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '120 days', NOW() - INTERVAL '6 days'),
('acc-014', 'dangthihuyen',    'dangthihuyen@gmail.com',    '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '115 days', NOW() - INTERVAL '3 days'),
('acc-015', 'maihuuphuc',      'maihuuphuc@gmail.com',      '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', false, true,  NOW() - INTERVAL '110 days', NOW() - INTERVAL '7 days'),
('acc-016', 'luongthithuy',    'luongthithuy@gmail.com',    '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '105 days', NOW() - INTERVAL '2 days'),
('acc-017', 'vinhquocthanh',   'vinhquocthanh@gmail.com',   '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '100 days', NOW() - INTERVAL '1 day'),
('acc-018', 'caokhanhlinh',    'caokhanhlinh@gmail.com',    '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  false, NOW() - INTERVAL '95 days',  NOW() - INTERVAL '10 days'),
('acc-019', 'levanquang',      'levanquang@gmail.com',      '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '90 days',  NOW() - INTERVAL '1 day'),
('acc-020', 'nguyenngocbich',  'nguyenngocbich@gmail.com',  '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'USER', true,  true,  NOW() - INTERVAL '85 days',  NOW() - INTERVAL '2 days'),
-- Admin accounts
('acc-adm1', 'admin_ducpm88',  'admin@matchingsn.vn',       '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'ADMIN', true, true, NOW() - INTERVAL '200 days', NOW() - INTERVAL '1 day'),
('acc-adm2', 'moderator_msn',  'moderator@matchingsn.vn',   '$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.', 'ADMIN', true, true, NOW() - INTERVAL '190 days', NOW() - INTERVAL '1 day');

-- ─────────────────────────────────────────────
-- 2. BẢNG: account.users (20 user)
-- ─────────────────────────────────────────────
INSERT INTO account.users (user_id, account_id, full_name, date_of_birth, gender, avatar_url, cover_url, bio, location, website, created_at, updated_at) VALUES
('usr-001', 'acc-001', 'Nguyen Van Nam',    '1998-03-15', 'MALE',   'https://ui-avatars.com/api/?name=Nguyen+Van+Nam&background=4A90E2&color=fff',   'https://picsum.photos/seed/cover1/1200/400',  'Dam me cong nghe va du lich. Hien dang lam viec tai TP.HCM',              'Quan 1, TP. Ho Chi Minh', 'https://github.com/nguyenvannam', NOW() - INTERVAL '180 days', NOW() - INTERVAL '1 day'),
('usr-002', 'acc-002', 'Tran Thi Hoa',      '2000-07-22', 'FEMALE', 'https://ui-avatars.com/api/?name=Tran+Thi+Hoa&background=E91E8C&color=fff',     'https://picsum.photos/seed/cover2/1200/400',  'Yeu thich nghe thuat, am nhac va ca phe. Song cham, yeu nhanh.',           'Quan Hoan Kiem, Ha Noi',  NULL, NOW() - INTERVAL '175 days', NOW() - INTERVAL '2 days'),
('usr-003', 'acc-003', 'Le Hoang Anh',      '1997-11-08', 'MALE',   'https://ui-avatars.com/api/?name=Le+Hoang+Anh&background=27AE60&color=fff',     'https://picsum.photos/seed/cover3/1200/400',  'Ky su phan mem | Tot nghiep DH Bach Khoa HCM | Yeu thich coding',         'Quan Thu Duc, TP. Ho Chi Minh', 'https://lehoanganh.dev', NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('usr-004', 'acc-004', 'Pham Thi Mai',      '2001-04-30', 'FEMALE', 'https://ui-avatars.com/api/?name=Pham+Thi+Mai&background=9B59B6&color=fff',     'https://picsum.photos/seed/cover4/1200/400',  'Sinh vien y khoa nam 4. Thich nau an va doc sach vao cuoi tuan.',           'Quan Hai Chau, Da Nang',  NULL, NOW() - INTERVAL '165 days', NOW() - INTERVAL '3 days'),
('usr-005', 'acc-005', 'Doan Minh Tuan',    '1995-09-17', 'MALE',   'https://ui-avatars.com/api/?name=Doan+Minh+Tuan&background=E67E22&color=fff',   'https://picsum.photos/seed/cover5/1200/400',  'Doanh nhan tre | Founder startup EdTech | Ca phe & Sach la nguon cam hung', 'Quan Ba Dinh, Ha Noi',    'https://doanminhtuan.vn', NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('usr-006', 'acc-006', 'Vo Thi Lan Huong',  '1999-12-05', 'FEMALE', 'https://ui-avatars.com/api/?name=Vo+Thi+Lan+Huong&background=E74C3C&color=fff', 'https://picsum.photos/seed/cover6/1200/400',  'Food blogger | Du lich khap moi mien dat nuoc | Instagram: @lanhuong.eats', 'Quan 7, TP. Ho Chi Minh', 'https://instagram.com/lanhuong.eats', NOW() - INTERVAL '155 days', NOW() - INTERVAL '5 days'),
('usr-007', 'acc-007', 'Bui Minh Duc',      '2002-06-14', 'MALE',   'https://ui-avatars.com/api/?name=Bui+Minh+Duc&background=16A085&color=fff',     'https://picsum.photos/seed/cover7/1200/400',  'Game thu chuyen nghiep | Dang hoc CNTT tai FPT University.',               'Quan Cau Giay, Ha Noi',   'https://twitch.tv/buiminhduc', NOW() - INTERVAL '150 days', NOW() - INTERVAL '2 days'),
('usr-008', 'acc-008', 'Ngo Thi Kim Loan',  '1998-02-28', 'FEMALE', 'https://ui-avatars.com/api/?name=Ngo+Thi+Kim+Loan&background=2980B9&color=fff', 'https://picsum.photos/seed/cover8/1200/400',  'Giao vien tieng Anh | Co gai Sai Gon yeu thich yoga va thien dinh.',        'Quan Binh Thanh, TP. Ho Chi Minh', NULL, NOW() - INTERVAL '145 days', NOW() - INTERVAL '1 day'),
('usr-009', 'acc-009', 'Hoang Duc Trung',   '1993-08-20', 'MALE',   'https://ui-avatars.com/api/?name=Hoang+Duc+Trung&background=8E44AD&color=fff',  'https://picsum.photos/seed/cover9/1200/400',  'Bac si | Chuyen khoa Tim mach tai BV Cho Ray | Yeu the thao.',           'Quan 5, TP. Ho Chi Minh', NULL, NOW() - INTERVAL '140 days', NOW() - INTERVAL '4 days'),
('usr-010', 'acc-010', 'Dinh Thu Phuong',   '2001-01-10', 'FEMALE', 'https://ui-avatars.com/api/?name=Dinh+Thu+Phuong&background=F39C12&color=fff',  'https://picsum.photos/seed/cover10/1200/400', 'Sinh vien Kien truc | Ve tranh va chup anh de ghi lai khoanh khac dep',    'Quan Dong Da, Ha Noi',    'https://behance.net/dinhthuphuong', NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('usr-011', 'acc-011', 'Tran Quoc Bao',     '1996-05-25', 'MALE',   'https://ui-avatars.com/api/?name=Tran+Quoc+Bao&background=1ABC9C&color=fff',   'https://picsum.photos/seed/cover11/1200/400', 'Lap trinh vien Backend | Python & Node.js | Yeu meo',                      'Quan Thanh Xuan, Ha Noi', 'https://github.com/tranquocbao', NOW() - INTERVAL '130 days', NOW() - INTERVAL '2 days'),
('usr-012', 'acc-012', 'Nguyen Thi Yen',   '1999-10-18', 'FEMALE', 'https://ui-avatars.com/api/?name=Nguyen+Thi+Yen&background=C0392B&color=fff',  'https://picsum.photos/seed/cover12/1200/400', 'Nha thiet ke do hoa | Chuyen ve thuong hieu va bao bi | Freelancer.',       'Quan Ngu Hanh Son, Da Nang', NULL, NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('usr-013', 'acc-013', 'Ly Van Phuoc',      '1994-07-03', 'MALE',   'https://ui-avatars.com/api/?name=Ly+Van+Phuoc&background=D35400&color=fff',    'https://picsum.photos/seed/cover13/1200/400', 'Dau bep 5 sao | Chia se cong thuc nau an truyen thong Viet Nam.',          'Quan Ninh Kieu, Can Tho', 'https://lyvanphuoc-food.vn', NOW() - INTERVAL '120 days', NOW() - INTERVAL '6 days'),
('usr-014', 'acc-014', 'Dang Thi Huyen',   '2000-03-07', 'FEMALE', 'https://ui-avatars.com/api/?name=Dang+Thi+Huyen&background=7F8C8D&color=fff',  'https://picsum.photos/seed/cover14/1200/400', 'Marketing Manager | Yeu thich chup anh va viet blog ve cuoc song',          'Quan Hoang Mai, Ha Noi',  NULL, NOW() - INTERVAL '115 days', NOW() - INTERVAL '3 days'),
('usr-015', 'acc-015', 'Mai Huu Phuc',      '1997-12-25', 'MALE',   'https://ui-avatars.com/api/?name=Mai+Huu+Phuc&background=2C3E50&color=fff',    'https://picsum.photos/seed/cover15/1200/400', 'Nhiep anh gia tu do | Chuyen anh cuoi va phong canh | Yeu leo nui.',        'Da Lat, Lam Dong',   'https://maiphotography.vn', NOW() - INTERVAL '110 days', NOW() - INTERVAL '7 days'),
('usr-016', 'acc-016', 'Luong Thi Thuy',    '2002-09-12', 'FEMALE', 'https://ui-avatars.com/api/?name=Luong+Thi+Thuy&background=6C3483&color=fff',  'https://picsum.photos/seed/cover16/1200/400', 'Sinh vien Kinh te DH Ngoai thuong | Yeu thich fashion va lam dep',          'Quan Tay Ho, Ha Noi',     NULL, NOW() - INTERVAL '105 days', NOW() - INTERVAL '2 days'),
('usr-017', 'acc-017', 'Vinh Quoc Thanh',   '1991-04-19', 'MALE',   'https://ui-avatars.com/api/?name=Vinh+Quoc+Thanh&background=117A65&color=fff', 'https://picsum.photos/seed/cover17/1200/400', 'CEO cong ty phan mem | Mentor cho cac ban tre startup',                     'Quan 2, TP. Ho Chi Minh', 'https://linkedin.com/in/vinhquocthanh', NOW() - INTERVAL '100 days', NOW() - INTERVAL '1 day'),
('usr-018', 'acc-018', 'Cao Khanh Linh',    '2003-06-30', 'FEMALE', 'https://ui-avatars.com/api/?name=Cao+Khanh+Linh&background=922B21&color=fff',  'https://picsum.photos/seed/cover18/1200/400', 'Streamer | Content Creator TikTok | Yeu anime va manga',                   'Quan Long Bien, Ha Noi',   NULL, NOW() - INTERVAL '95 days', NOW() - INTERVAL '10 days'),
('usr-019', 'acc-019', 'Le Van Quang',      '1990-11-02', 'MALE',   'https://ui-avatars.com/api/?name=Le+Van+Quang&background=1F618D&color=fff',    'https://picsum.photos/seed/cover19/1200/400', 'Luat su | Bao ve quyen loi nguoi tieu dung | Thich doc sach lich su.',    'Quan Hoan Kiem, Ha Noi',  NULL, NOW() - INTERVAL '90 days', NOW() - INTERVAL '1 day'),
('usr-020', 'acc-020', 'Nguyen Ngoc Bich',  '1998-08-16', 'FEMALE', 'https://ui-avatars.com/api/?name=Nguyen+Ngoc+Bich&background=76448A&color=fff', 'https://picsum.photos/seed/cover20/1200/400', 'Nha tam ly hoc | Thich thien dinh va yoga | Song tich cuc tung ngay.',    'Quan Phu Nhuan, TP. Ho Chi Minh', 'https://tamlyxanh.vn', NOW() - INTERVAL '85 days', NOW() - INTERVAL '2 days');

-- ─────────────────────────────────────────────
-- 3. BẢNG: account.user_profiles (20 user)
-- ─────────────────────────────────────────────
INSERT INTO account.user_profiles (profile_id, user_id, phone_number, relationship_status, education, work, interests, privacy_level, created_at, updated_at) VALUES
('prf-001', 'usr-001', '0901234561', 'Doc than',         'DH Bach Khoa TP.HCM - CNTT (2016-2020)',              'Ky su phan mem tai FPT Software',        ARRAY['Cong nghe','Du lich','Am nhac','The thao'], 'PUBLIC',   NOW() - INTERVAL '180 days', NOW() - INTERVAL '1 day'),
('prf-002', 'usr-002', '0912345672', 'Doc than',         'DH My thuat Viet Nam (2018-2022)',                    'Hoa si freelance',                        ARRAY['Nghe thuat','Am nhac','Ca phe','Phim anh'], 'PUBLIC',  NOW() - INTERVAL '175 days', NOW() - INTERVAL '2 days'),
('prf-003', 'usr-003', '0923456783', 'Hen ho',           'DH Bach Khoa TP.HCM - CNTT (2015-2019)',              'Senior Developer tai VNG Corporation',    ARRAY['Lap trinh','Cong nghe','Gaming','Doc sach'], 'PUBLIC', NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('prf-004', 'usr-004', NULL,         'Doc than',         'DH Y Duoc TP.HCM - Y khoa (2019-nay)',                'Sinh vien y khoa',                        ARRAY['Y hoc','Nau an','Doc sach','Thien nhien'], 'FRIENDS', NOW() - INTERVAL '165 days', NOW() - INTERVAL '3 days'),
('prf-005', 'usr-005', '0945678905', 'Doc than',         'DH Kinh te Quoc dan Ha Noi (2013-2017)',             'Founder & CEO tai EduViet JSC',           ARRAY['Kinh doanh','Doc sach','Ca phe','Khoi nghiep'], 'PUBLIC', NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('prf-006', 'usr-006', '0956789016', 'Doc than',         'DH Khoa hoc Xa hoi va Nhan van - Bao chi',           'Food Blogger & Influencer',               ARRAY['Am thuc','Du lich','Chup anh','Mang xa hoi'], 'PUBLIC', NOW() - INTERVAL '155 days', NOW() - INTERVAL '5 days'),
('prf-007', 'usr-007', NULL,         'Doc than',         'DH FPT Ha Noi - CNTT (2020-nay)',                     'Sinh vien + Streamer game',               ARRAY['Gaming','Anime','Manga','Cong nghe'], 'PUBLIC',  NOW() - INTERVAL '150 days', NOW() - INTERVAL '2 days'),
('prf-008', 'usr-008', '0978901238', 'Doc than',         'DH Ngoai ngu - DH Quoc gia HN (2016-2020)',          'Giao vien tieng Anh tai Trung tam Anh ngu Apollo', ARRAY['Yoga','Thien','Ngoai ngu','Am nhac'], 'PUBLIC', NOW() - INTERVAL '145 days', NOW() - INTERVAL '1 day'),
('prf-009', 'usr-009', '0989012349', 'Da ket hon',       'DH Y Duoc TP.HCM - Bac si da khoa (2011-2017)',      'Bac si Tim mach tai BV Cho Ray',         ARRAY['Y hoc','The thao','Gia dinh','Suc khoe'], 'FRIENDS', NOW() - INTERVAL '140 days', NOW() - INTERVAL '4 days'),
('prf-010', 'usr-010', '0990123450', 'Doc than',         'DH Kien truc Ha Noi (2019-nay)',                      'Sinh vien kien truc + Freelance Designer', ARRAY['Kien truc','Ve tranh','Chup anh','Thiet ke'], 'PUBLIC', NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('prf-011', 'usr-011', '0901234561', 'Doc than',         'DH Cong nghe - DH Quoc gia HN (2014-2018)',           'Backend Developer tai Grab Vietnam',      ARRAY['Lap trinh','Meo','Am nhac','Du lich'], 'PUBLIC',  NOW() - INTERVAL '130 days', NOW() - INTERVAL '2 days'),
('prf-012', 'usr-012', NULL,         'Doc than',         'DH Kien truc Da Nang - Thiet ke do hoa',             'Graphic Designer Freelancer',             ARRAY['Thiet ke','Nghe thuat','Photography','Phim anh'], 'PUBLIC', NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('prf-013', 'usr-013', '0923456783', 'Da ket hon',       'DH Cong nghe Thuc pham TP.HCM (2012-2016)',           'Bep truong tai Nha hang Phuong Nam',     ARRAY['Am thuc','Nau an','Du lich','Gia dinh'], 'FRIENDS', NOW() - INTERVAL '120 days', NOW() - INTERVAL '6 days'),
('prf-014', 'usr-014', '0934567894', 'Doc than',         'DH Kinh te - DH Quoc gia HN (2018-2022)',             'Marketing Manager tai Vingroup',          ARRAY['Marketing','Chup anh','Viet lach','Thoi trang'], 'PUBLIC', NOW() - INTERVAL '115 days', NOW() - INTERVAL '3 days'),
('prf-015', 'usr-015', '0945678905', 'Dang hen ho',      'DH Khoa hoc Tu nhien TP.HCM - Vat ly (2015-2019)',   'Nhiep anh gia tu do',                    ARRAY['Nhiep anh','Leo nui','Du lich','Thien nhien'], 'PUBLIC', NOW() - INTERVAL '110 days', NOW() - INTERVAL '7 days'),
('prf-016', 'usr-016', NULL,         'Doc than',         'DH Ngoai thuong Ha Noi (2020-nay)',                   'Sinh vien + Cong tac vien Marketing',    ARRAY['Thoi trang','Lam dep','Am nhac','Mang xa hoi'], 'PUBLIC', NOW() - INTERVAL '105 days', NOW() - INTERVAL '2 days'),
('prf-017', 'usr-017', '0967890117', 'Da ket hon',       'DH Bach Khoa HN - CNTT (2009-2013)',                  'CEO tai TechViet Solutions JSC',          ARRAY['Cong nghe','Kinh doanh','Doc sach','Golf'], 'PRIVATE', NOW() - INTERVAL '100 days', NOW() - INTERVAL '1 day'),
('prf-018', 'usr-018', '0978901238', 'Doc than',         'DH San khau Dien anh (2021-nay)',                     'Streamer + Content Creator',              ARRAY['Anime','Manga','Gaming','Am nhac'], 'PUBLIC',   NOW() - INTERVAL '95 days', NOW() - INTERVAL '10 days'),
('prf-019', 'usr-019', '0989012349', 'Doc than',         'DH Luat Ha Noi (2008-2012)',                          'Luat su tai Van phong Luat Dinh Cao',   ARRAY['Luat phap','Doc sach','Lich su','Am nhac'], 'FRIENDS', NOW() - INTERVAL '90 days', NOW() - INTERVAL '1 day'),
('prf-020', 'usr-020', '0990123450', 'Doc than',         'DH Khoa hoc Xa hoi - Tam ly hoc (2016-2020)',         'Chuyen vien tam ly tai Phong kham Tam ly Ha Noi', ARRAY['Tam ly hoc','Yoga','Thien','Sach'], 'PUBLIC', NOW() - INTERVAL '85 days', NOW() - INTERVAL '2 days');

-- ─────────────────────────────────────────────
-- 4. BẢNG: account.user_verifications (20 records)
-- ─────────────────────────────────────────────
INSERT INTO account.user_verifications (verification_id, account_id, type, token, expires_at, is_used, created_at, updated_at) VALUES
('ver-001', 'acc-001', 'EMAIL',          'tok_email_001_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '180 days', NOW() - INTERVAL '180 days'),
('ver-002', 'acc-002', 'EMAIL',          'tok_email_002_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '175 days', NOW() - INTERVAL '175 days'),
('ver-003', 'acc-003', 'EMAIL',          'tok_email_003_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('ver-004', 'acc-004', 'EMAIL',          'tok_email_004_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '165 days', NOW() - INTERVAL '165 days'),
('ver-005', 'acc-005', 'EMAIL',          'tok_email_005_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('ver-006', 'acc-006', 'EMAIL',          'tok_email_006_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('ver-007', 'acc-007', 'EMAIL',          'tok_email_007_pending',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('ver-008', 'acc-008', 'EMAIL',          'tok_email_008_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('ver-009', 'acc-009', 'EMAIL',          'tok_email_009_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('ver-010', 'acc-010', 'EMAIL',          'tok_email_010_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('ver-011', 'acc-001', 'PASSWORD_RESET', 'tok_reset_001_used',     NOW() - INTERVAL '50 days', true, NOW() - INTERVAL '60 days',  NOW() - INTERVAL '60 days'),
('ver-012', 'acc-011', 'EMAIL',          'tok_email_011_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('ver-013', 'acc-012', 'EMAIL',          'tok_email_012_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '125 days', NOW() - INTERVAL '125 days'),
('ver-014', 'acc-013', 'EMAIL',          'tok_email_013_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('ver-015', 'acc-014', 'EMAIL',          'tok_email_014_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days'),
('ver-016', 'acc-015', 'EMAIL',          'tok_email_015_pending',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days'),
('ver-017', 'acc-016', 'EMAIL',          'tok_email_016_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '105 days', NOW() - INTERVAL '105 days'),
('ver-018', 'acc-017', 'EMAIL',          'tok_email_017_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('ver-019', 'acc-018', 'EMAIL',          'tok_email_018_verified', NOW() + INTERVAL '7 days', true,  NOW() - INTERVAL '95 days',  NOW() - INTERVAL '95 days'),
('ver-020', 'acc-003', 'PASSWORD_RESET', 'tok_reset_003_pending',  NOW() + INTERVAL '1 day', false,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day');

-- ─────────────────────────────────────────────
-- 5. BẢNG: account.admin_profiles (2 admins)
-- ─────────────────────────────────────────────
INSERT INTO account.admin_profiles (admin_id, account_id, department, permissions, created_at, updated_at) VALUES
('adm-001', 'acc-adm1', 'Ky thuat & Van hanh', ARRAY['USER_MANAGE','CONTENT_MODERATE','ADS_MANAGE','REPORT_REVIEW','SYSTEM_CONFIG'], NOW() - INTERVAL '200 days', NOW() - INTERVAL '1 day'),
('adm-002', 'acc-adm2', 'Kiem duyet Noi dung',  ARRAY['CONTENT_MODERATE','REPORT_REVIEW','USER_WARN'],                                NOW() - INTERVAL '190 days', NOW() - INTERVAL '1 day');
