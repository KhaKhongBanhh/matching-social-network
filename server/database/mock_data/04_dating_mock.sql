-- ============================================================
-- MOCK DATA: Schema DATING
-- Mô tả: Dating profiles, preferences, swipes, matches
-- ============================================================

-- ─────────────────────────────────────────────
-- 1. BẢNG: dating.dating_profiles (20 records)
-- ─────────────────────────────────────────────
INSERT INTO dating.dating_profiles (dating_profile_id, user_id, bio, is_active, created_at, updated_at) VALUES
('dp-001', 'usr-001', 'Minh la Nam, ky su phan mem 26 tuoi o HCM. Tim co gai yeu thich du lich va an uong. Cuoi tuan thich di kham pha quan ca phe moi hoac leo nui. Ket ban truoc nhe!', true, NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('dp-002', 'usr-002', 'Hoa day - Artist o Ha Noi. Thich nguoi biet tran trong nhung dieu nho. Cuoi tuan minh hay di tham bao tang, lang nghe am nhac acoustic. Tim ban tram tinh, vui tinh.', true, NOW() - INTERVAL '165 days', NOW() - INTERVAL '2 days'),
('dp-003', 'usr-003', 'Dev tha thu 27 tuoi, code ngay chill toi. Tim nang thi truong hoac doc lap. Minh tham am nhac indie, hai hang hang tuan, doc sach buoi sang. Real, no game.', true, NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('dp-004', 'usr-004', 'Sinh vien y khoa 23 tuoi Da Nang. Cuoc song banh chay nhung van tim ket noi that su. Yeu thich nau an, chiem nguong thien nhien. Tim nguoi de noi chuyen va gian di.', true, NOW() - INTERVAL '155 days', NOW() - INTERVAL '3 days'),
('dp-005', 'usr-005', 'Entrepreneur 30 tuoi, CEO startup edtech. Biet ro minh muon gi trong cuoc song. Tim nguoi ban dong hanh tham vong, quan tam den tuong lai. Coffee date truoc nhe.', true, NOW() - INTERVAL '150 days', NOW() - INTERVAL '1 day'),
('dp-006', 'usr-006', 'Food blogger duoc nhieu nguoi biet. Tim nguoi dam de an ngon cung minh khap noi! Cuoi tuan hay di kham pha hang quan moi. Neu thich an uong, chung ta co chuyen de noi!', true, NOW() - INTERVAL '145 days', NOW() - INTERVAL '5 days'),
('dp-007', 'usr-007', 'Gamer + sinh vien CNTT 22 tuoi. Khong ngai anh cute nhung thich nguoi that tinh. Thich anime, manga, ca phe sua da. Tim gamer girl cung choi game hoac nguoi chap nhan minh play game.', true, NOW() - INTERVAL '140 days', NOW() - INTERVAL '2 days'),
('dp-008', 'usr-008', 'Giao vien Tieng Anh 26 tuoi. Tim nguoi tiem tinh than, yeu cuoc song binh thuong. Minh thich yoga, doc sach, nghe nhac. Khong tim drama, chi muon ket noi that su.', true, NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('dp-009', 'usr-009', 'Bac si 31 tuoi, cuoc song ban ron nhung tim nguoi quan trong. Tim nguoi bang long voi lich hen chet cua bac si :) Yeu thich the thao, xem bong da, du lich.', false, NOW() - INTERVAL '130 days', NOW() - INTERVAL '4 days'),
('dp-010', 'usr-010', 'Sinh vien kien truc 23 tuoi, song bang am nhac va hinh anh. Tim nguoi yeu nghe thuat nhu minh. Hay cung minh di xem trien lam, chup anh lang thang pho phuong.', true, NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('dp-011', 'usr-011', 'Backend dev 28 tuoi, nguoi Ha Noi goc. Co meo ten Miu lam thu. Tim nguoi yeu dong vat, thoai mai voi meo o nha. Thich code, doc sach, nghe nhac lo fi.', true, NOW() - INTERVAL '120 days', NOW() - INTERVAL '2 days'),
('dp-012', 'usr-012', 'Graphic designer 25 tuoi o Da Nang. Nhom nguoi thich nghe thuat, phim anh, biet quy trong cai dep. Tim nguoi song cham, biet thu vi trong cuoc song thuong nhat.', true, NOW() - INTERVAL '115 days', NOW() - INTERVAL '1 day'),
('dp-013', 'usr-013', 'Dau bep 30 tuoi o Can Tho. Cuoi tuan thu 7 co the nau an cho nguoi ay an. Tim ban thu vi hon la tinh cam voi. An ngon roi moi tinh sau, phai khong nao?', false, NOW() - INTERVAL '110 days', NOW() - INTERVAL '6 days'),
('dp-014', 'usr-014', 'Marketing girl 24 tuoi Ha Noi. Nang dong, sang tao, thich kham pha. Tim nguoi biet lang nghe, co tam nhin xa. Ca phe buoi sang, phim toi cuoi tuan - perfect date!', true, NOW() - INTERVAL '105 days', NOW() - INTERVAL '3 days'),
('dp-015', 'usr-015', 'Photographer 27 tuoi, hay di lang thang mot minh. Tim nguoi khong ngai di san anh dep tu 5h sang. Neu you thich thien nhien va anh dep, chung ta se hop nhau!', true, NOW() - INTERVAL '100 days', NOW() - INTERVAL '7 days'),
('dp-016', 'usr-016', 'Sinh vien Ngoai thuong 22 tuoi Ha Noi. Yeu cuoc song, yeu thoi trang, yeu ca phe. Tim anh hoac ban trai truong thanh, biet cach doi xu tot. No toxic please!', true, NOW() - INTERVAL '95 days', NOW() - INTERVAL '2 days'),
('dp-017', 'usr-017', 'CEO 34 tuoi, da co gia dinh nhung tim ban dong hanh cho cac hoat dong ngoai troi: golf, leo nui, cycling. Chu ly: Da co vo, chi tim ban be, no romance.', true, NOW() - INTERVAL '90 days', NOW() - INTERVAL '1 day'),
('dp-018', 'usr-018', 'Streamer TikTok 21 tuoi. Vui tinh, ham vui, thich anime. Tim nguoi biet enjoy cuoc song va khong ngan ngai tham gia cac hoat dong fun cung minh!', true, NOW() - INTERVAL '85 days', NOW() - INTERVAL '10 days'),
('dp-019', 'usr-019', 'Luat su 34 tuoi. Ban ron nhung biet tran trong thoi gian cua ban than. Tim nguoi truong thanh, co dinh huong trong cuoc song. Toi thich tra so cung ca phe sam.', false, NOW() - INTERVAL '80 days', NOW() - INTERVAL '1 day'),
('dp-020', 'usr-020', 'Tam ly hoc 26 tuoi. Lang nghe tot, hieu nguoi. Tim nguoi tu tin, biet minh muon gi, khong so de lo. Cung nhau phat trien la dieu quan trong nhat trong quan he.', true, NOW() - INTERVAL '75 days', NOW() - INTERVAL '2 days');

-- ─────────────────────────────────────────────
-- 2. BẢNG: dating.dating_media (20 records)
-- ─────────────────────────────────────────────
INSERT INTO dating.dating_media (media_id, dating_profile_id, url, type, is_primary, created_at, updated_at) VALUES
('dm-001', 'dp-001', 'https://picsum.photos/seed/dating1a/400/600', 'IMAGE', true,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('dm-002', 'dp-001', 'https://picsum.photos/seed/dating1b/400/600', 'IMAGE', false, NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('dm-003', 'dp-002', 'https://picsum.photos/seed/dating2a/400/600', 'IMAGE', true,  NOW() - INTERVAL '165 days', NOW() - INTERVAL '2 days'),
('dm-004', 'dp-003', 'https://picsum.photos/seed/dating3a/400/600', 'IMAGE', true,  NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('dm-005', 'dp-003', 'https://picsum.photos/seed/dating3b/400/600', 'IMAGE', false, NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('dm-006', 'dp-004', 'https://picsum.photos/seed/dating4a/400/600', 'IMAGE', true,  NOW() - INTERVAL '155 days', NOW() - INTERVAL '3 days'),
('dm-007', 'dp-005', 'https://picsum.photos/seed/dating5a/400/600', 'IMAGE', true,  NOW() - INTERVAL '150 days', NOW() - INTERVAL '1 day'),
('dm-008', 'dp-006', 'https://picsum.photos/seed/dating6a/400/600', 'IMAGE', true,  NOW() - INTERVAL '145 days', NOW() - INTERVAL '5 days'),
('dm-009', 'dp-007', 'https://picsum.photos/seed/dating7a/400/600', 'IMAGE', true,  NOW() - INTERVAL '140 days', NOW() - INTERVAL '2 days'),
('dm-010', 'dp-008', 'https://picsum.photos/seed/dating8a/400/600', 'IMAGE', true,  NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('dm-011', 'dp-010', 'https://picsum.photos/seed/dating10a/400/600', 'IMAGE', true, NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('dm-012', 'dp-011', 'https://picsum.photos/seed/dating11a/400/600', 'IMAGE', true, NOW() - INTERVAL '120 days', NOW() - INTERVAL '2 days'),
('dm-013', 'dp-012', 'https://picsum.photos/seed/dating12a/400/600', 'IMAGE', true, NOW() - INTERVAL '115 days', NOW() - INTERVAL '1 day'),
('dm-014', 'dp-014', 'https://picsum.photos/seed/dating14a/400/600', 'IMAGE', true, NOW() - INTERVAL '105 days', NOW() - INTERVAL '3 days'),
('dm-015', 'dp-015', 'https://picsum.photos/seed/dating15a/400/600', 'IMAGE', true, NOW() - INTERVAL '100 days', NOW() - INTERVAL '7 days'),
('dm-016', 'dp-016', 'https://picsum.photos/seed/dating16a/400/600', 'IMAGE', true, NOW() - INTERVAL '95 days',  NOW() - INTERVAL '2 days'),
('dm-017', 'dp-018', 'https://picsum.photos/seed/dating18a/400/600', 'IMAGE', true, NOW() - INTERVAL '85 days',  NOW() - INTERVAL '10 days'),
('dm-018', 'dp-020', 'https://picsum.photos/seed/dating20a/400/600', 'IMAGE', true, NOW() - INTERVAL '75 days',  NOW() - INTERVAL '2 days'),
('dm-019', 'dp-014', 'https://picsum.photos/seed/dating14b/400/600', 'IMAGE', false, NOW() - INTERVAL '105 days', NOW() - INTERVAL '3 days'),
('dm-020', 'dp-016', 'https://picsum.photos/seed/dating16b/400/600', 'IMAGE', false, NOW() - INTERVAL '95 days', NOW() - INTERVAL '2 days');

-- ─────────────────────────────────────────────
-- 3. BẢNG: dating.dating_preferences (20 records)
-- ─────────────────────────────────────────────
INSERT INTO dating.dating_preferences (pref_id, dating_profile_id, min_age, max_age, preferred_gender, max_distance_km, created_at, updated_at) VALUES
('pref-001', 'dp-001', 20, 30, 'FEMALE', 50,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('pref-002', 'dp-002', 22, 32, 'MALE',   30,  NOW() - INTERVAL '165 days', NOW() - INTERVAL '2 days'),
('pref-003', 'dp-003', 20, 30, 'FEMALE', 50,  NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('pref-004', 'dp-004', 22, 32, 'MALE',   100, NOW() - INTERVAL '155 days', NOW() - INTERVAL '3 days'),
('pref-005', 'dp-005', 24, 35, 'FEMALE', 50,  NOW() - INTERVAL '150 days', NOW() - INTERVAL '1 day'),
('pref-006', 'dp-006', 24, 36, 'MALE',   50,  NOW() - INTERVAL '145 days', NOW() - INTERVAL '5 days'),
('pref-007', 'dp-007', 18, 26, 'FEMALE', 20,  NOW() - INTERVAL '140 days', NOW() - INTERVAL '2 days'),
('pref-008', 'dp-008', 24, 35, 'MALE',   30,  NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('pref-009', 'dp-009', 25, 38, 'FEMALE', 30,  NOW() - INTERVAL '130 days', NOW() - INTERVAL '4 days'),
('pref-010', 'dp-010', 20, 30, 'MALE',   100, NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('pref-011', 'dp-011', 22, 32, 'FEMALE', 30,  NOW() - INTERVAL '120 days', NOW() - INTERVAL '2 days'),
('pref-012', 'dp-012', 22, 32, 'MALE',   100, NOW() - INTERVAL '115 days', NOW() - INTERVAL '1 day'),
('pref-013', 'dp-013', 24, 36, 'FEMALE', 50,  NOW() - INTERVAL '110 days', NOW() - INTERVAL '6 days'),
('pref-014', 'dp-014', 24, 35, 'MALE',   30,  NOW() - INTERVAL '105 days', NOW() - INTERVAL '3 days'),
('pref-015', 'dp-015', 22, 32, 'FEMALE', 200, NOW() - INTERVAL '100 days', NOW() - INTERVAL '7 days'),
('pref-016', 'dp-016', 22, 30, 'MALE',   30,  NOW() - INTERVAL '95 days',  NOW() - INTERVAL '2 days'),
('pref-017', 'dp-017', 25, 40, 'ANY',    50,  NOW() - INTERVAL '90 days',  NOW() - INTERVAL '1 day'),
('pref-018', 'dp-018', 18, 26, 'ANY',    50,  NOW() - INTERVAL '85 days',  NOW() - INTERVAL '10 days'),
('pref-019', 'dp-019', 27, 40, 'FEMALE', 30,  NOW() - INTERVAL '80 days',  NOW() - INTERVAL '1 day'),
('pref-020', 'dp-020', 24, 36, 'MALE',   50,  NOW() - INTERVAL '75 days',  NOW() - INTERVAL '2 days');

-- ─────────────────────────────────────────────
-- 4. BẢNG: dating.swipe_interactions (25 records)
-- ─────────────────────────────────────────────
INSERT INTO dating.swipe_interactions (swipe_id, swiper_id, swiped_id, direction, created_at, updated_at) VALUES
('swp-001', 'usr-001', 'usr-002', 'RIGHT', NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('swp-002', 'usr-001', 'usr-008', 'RIGHT', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('swp-003', 'usr-001', 'usr-014', 'SUPER', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('swp-004', 'usr-001', 'usr-016', 'LEFT',  NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('swp-005', 'usr-001', 'usr-020', 'RIGHT', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('swp-006', 'usr-002', 'usr-001', 'RIGHT', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('swp-007', 'usr-002', 'usr-003', 'RIGHT', NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('swp-008', 'usr-002', 'usr-005', 'SUPER', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('swp-009', 'usr-002', 'usr-011', 'LEFT',  NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('swp-010', 'usr-003', 'usr-004', 'RIGHT', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('swp-011', 'usr-003', 'usr-008', 'RIGHT', NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('swp-012', 'usr-003', 'usr-016', 'SUPER', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('swp-013', 'usr-004', 'usr-003', 'RIGHT', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('swp-014', 'usr-004', 'usr-011', 'RIGHT', NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('swp-015', 'usr-005', 'usr-002', 'RIGHT', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('swp-016', 'usr-005', 'usr-014', 'RIGHT', NOW() - INTERVAL '143 days', NOW() - INTERVAL '143 days'),
('swp-017', 'usr-006', 'usr-003', 'RIGHT', NOW() - INTERVAL '138 days', NOW() - INTERVAL '138 days'),
('swp-018', 'usr-006', 'usr-015', 'SUPER', NOW() - INTERVAL '133 days', NOW() - INTERVAL '133 days'),
('swp-019', 'usr-007', 'usr-016', 'RIGHT', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('swp-020', 'usr-008', 'usr-001', 'RIGHT', NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('swp-021', 'usr-008', 'usr-011', 'RIGHT', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('swp-022', 'usr-010', 'usr-005', 'RIGHT', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('swp-023', 'usr-014', 'usr-001', 'RIGHT', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('swp-024', 'usr-016', 'usr-007', 'RIGHT', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('swp-025', 'usr-020', 'usr-001', 'RIGHT', NOW() - INTERVAL '139 days', NOW() - INTERVAL '139 days');

-- ─────────────────────────────────────────────
-- 5. BẢNG: dating.dating_matches (10 matches)
-- ─────────────────────────────────────────────
INSERT INTO dating.dating_matches (match_id, user_id_1, user_id_2, is_active, matched_at, created_at, updated_at) VALUES
('mch-001', 'usr-001', 'usr-002', true,  NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('mch-002', 'usr-001', 'usr-008', true,  NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('mch-003', 'usr-001', 'usr-014', true,  NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('mch-004', 'usr-001', 'usr-020', true,  NOW() - INTERVAL '139 days', NOW() - INTERVAL '139 days', NOW() - INTERVAL '139 days'),
('mch-005', 'usr-002', 'usr-003', false, NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days', NOW() - INTERVAL '50 days'),
('mch-006', 'usr-003', 'usr-004', true,  NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('mch-007', 'usr-003', 'usr-016', true,  NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('mch-008', 'usr-006', 'usr-015', true,  NOW() - INTERVAL '133 days', NOW() - INTERVAL '133 days', NOW() - INTERVAL '133 days'),
('mch-009', 'usr-007', 'usr-016', true,  NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('mch-010', 'usr-008', 'usr-011', true,  NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days');
