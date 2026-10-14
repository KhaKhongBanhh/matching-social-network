-- ============================================================
-- MOCK DATA: Schema NOTIFICATION + ADVERTISEMENT + AI_DATA
-- ============================================================

-- ─────────────────────────────────────────────
-- SCHEMA: NOTIFICATION
-- ─────────────────────────────────────────────

-- 1. BẢNG: notification.notifications (25 records)
INSERT INTO notification.notifications (notification_id, recipient_id, sender_id, type, title, body, data, is_read, created_at, updated_at) VALUES
('ntf-001', 'usr-001', 'usr-002', 'FRIEND_REQUEST',  'Loi moi ket ban moi', 'Tran Thi Hoa da gui loi moi ket ban cho ban', '{"request_id":"freq-019"}', false, NOW() - INTERVAL '5 days',   NOW() - INTERVAL '5 days'),
('ntf-002', 'usr-001', 'usr-003', 'POST_LIKE',        'Nguoi ban thich bai viet cua ban', 'Le Hoang Anh da thich bai viet "Hom nay check-in..."', '{"post_id":"post-001"}', true, NOW() - INTERVAL '169 days', NOW() - INTERVAL '160 days'),
('ntf-003', 'usr-001', 'usr-005', 'POST_COMMENT',     'Binh luan moi tren bai viet', 'Doan Minh Tuan da binh luan: "Anh cam hung qua!"', '{"post_id":"post-005","comment_id":"cmt-004"}', true, NOW() - INTERVAL '158 days', NOW() - INTERVAL '150 days'),
('ntf-004', 'usr-001', 'usr-002', 'DATING_MATCH',     'Ban vua co match moi!', 'Ban va Tran Thi Hoa da like nhau. Bat dau noi chuyen ngay!', '{"match_id":"mch-001"}', true, NOW() - INTERVAL '159 days', NOW() - INTERVAL '155 days'),
('ntf-005', 'usr-001', 'usr-008', 'DATING_MATCH',     'Ban vua co match moi!', 'Ban va Ngo Thi Kim Loan da like nhau!', '{"match_id":"mch-002"}', true, NOW() - INTERVAL '154 days', NOW() - INTERVAL '150 days'),
('ntf-006', 'usr-002', 'usr-001', 'MESSAGE',          'Tin nhan moi tu Nguyen Van Nam', 'Tuyet! Bao gio vao anh se dan di an...', '{"conversation_id":"conv-001","message_id":"msg-005"}', false, NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
('ntf-007', 'usr-002', 'usr-001', 'DATING_MATCH',     'Ban vua co match moi!', 'Ban va Nguyen Van Nam da like nhau!', '{"match_id":"mch-001"}', true, NOW() - INTERVAL '159 days', NOW() - INTERVAL '155 days'),
('ntf-008', 'usr-003', 'usr-010', 'POST_COMMENT',     'Binh luan moi tren bai viet', 'Dinh Thu Phuong: "Ban ve dep qua! Phong cach Dong Duong..."', '{"post_id":"post-010","comment_id":"cmt-009"}', true, NOW() - INTERVAL '147 days', NOW() - INTERVAL '140 days'),
('ntf-009', 'usr-003', NULL,      'SYSTEM',           'Thong bao he thong', 'He thong MSN da cap nhat len phien ban moi v2.1', '{"version":"2.1.0"}', true, NOW() - INTERVAL '50 days', NOW() - INTERVAL '50 days'),
('ntf-010', 'usr-005', 'usr-009', 'FRIEND_ACCEPT',    'Yeu cau ket ban duoc chap nhan', 'Hoang Duc Trung da chap nhan loi moi ket ban cua ban', '{"friendship_id":"frd-009"}', true, NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('ntf-011', 'usr-006', 'usr-001', 'POST_COMMENT',     'Binh luan moi tren bai viet', 'Nguyen Van Nam: "Bao gio minh len HN, phai an thu lieu."', '{"post_id":"post-006","comment_id":"cmt-005"}', true, NOW() - INTERVAL '157 days', NOW() - INTERVAL '155 days'),
('ntf-012', 'usr-006', 'usr-015', 'DATING_MATCH',     'Ban vua co match moi!', 'Ban va Mai Huu Phuc da like nhau!', '{"match_id":"mch-008"}', false, NOW() - INTERVAL '133 days', NOW() - INTERVAL '133 days'),
('ntf-013', 'usr-007', 'usr-016', 'DATING_MATCH',     'Ban vua co match moi!', 'Ban va Luong Thi Thuy da like nhau!', '{"match_id":"mch-009"}', true, NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('ntf-014', 'usr-008', 'usr-001', 'MESSAGE',          'Tin nhan moi tu Nguyen Van Nam', 'Hi Kim Loan! Toi thay ban day yoga...', '{"conversation_id":"conv-002","message_id":"msg-008"}', false, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
('ntf-015', 'usr-009', 'usr-020', 'POST_LIKE',        'Nguoi ban thich bai viet cua ban', 'Nguyen Ngoc Bich da thich bai viet "Ca phau thuat..."', '{"post_id":"post-009"}', true, NOW() - INTERVAL '149 days', NOW() - INTERVAL '145 days'),
('ntf-016', 'usr-010', 'usr-012', 'FRIEND_REQUEST',   'Loi moi ket ban moi', 'Nguyen Thi Yen da gui loi moi ket ban cho ban', '{"request_id":"freq-010"}', true, NOW() - INTERVAL '138 days', NOW() - INTERVAL '135 days'),
('ntf-017', 'usr-011', 'usr-003', 'POST_LIKE',        'Nguoi ban thich bai viet cua ban', 'Le Hoang Anh da thich bai viet "Toi moi open-source..."', '{"post_id":"post-011"}', true, NOW() - INTERVAL '144 days', NOW() - INTERVAL '140 days'),
('ntf-018', 'usr-011', 'usr-001', 'POST_COMMENT',     'Binh luan moi', 'Nguyen Van Nam: "1000 stars! Tuyet voi qua!"', '{"post_id":"post-025","comment_id":"cmt-019"}', false, NOW() - INTERVAL '89 days', NOW() - INTERVAL '89 days'),
('ntf-019', 'usr-014', 'usr-001', 'POST_SHARE',       'Bai viet cua ban duoc chia se', 'Nguyen Van Nam da chia se bai viet cua ban', '{"post_id":"post-015","share_id":"shr-004"}', true, NOW() - INTERVAL '134 days', NOW() - INTERVAL '130 days'),
('ntf-020', 'usr-015', 'usr-006', 'POST_COMMENT',     'Binh luan moi', 'Vo Thi Lan Huong: "Anh dep xuat sac! Chup luc may gio..."', '{"post_id":"post-015","comment_id":"cmt-013"}', true, NOW() - INTERVAL '134 days', NOW() - INTERVAL '130 days'),
('ntf-021', 'usr-017', 'usr-003', 'POST_SHARE',       'Bai viet cua ban duoc chia se', 'Le Hoang Anh da chia se bai viet cua ban', '{"post_id":"post-024","share_id":"shr-008"}', false, NOW() - INTERVAL '94 days', NOW() - INTERVAL '94 days'),
('ntf-022', 'usr-020', 'usr-002', 'MESSAGE',          'Tin nhan moi tu Tran Thi Hoa', 'Ban Bich oi, minh dang co van de...', '{"conversation_id":"conv-009","message_id":"msg-024"}', true, NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('ntf-023', 'usr-001', NULL,      'SYSTEM',           'Chuc mung! Profile cua ban duoc hoan thien 100%', 'Hay tao bai viet dau tien cua ban de ket noi voi ban be!', NULL, true, NOW() - INTERVAL '180 days', NOW() - INTERVAL '180 days'),
('ntf-024', 'usr-002', 'usr-006', 'FRIEND_REQUEST',   'Loi moi ket ban moi', 'Vo Thi Lan Huong da gui loi moi ket ban cho ban', '{"request_id":"freq-020"}', false, NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'),
('ntf-025', 'usr-003', 'usr-001', 'COMMENT_LIKE',     'Nguoi ban thich binh luan cua ban', 'Nguyen Van Nam da thich binh luan cua ban', '{"comment_id":"cmt-010"}', false, NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days');

-- 2. BẢNG: notification.user_notification_settings (20 records)
INSERT INTO notification.user_notification_settings (setting_id, user_id, push_enabled, email_enabled, friend_requests, messages, post_likes, post_comments, dating_matches, created_at, updated_at) VALUES
('nts-001', 'usr-001', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '180 days', NOW() - INTERVAL '1 day'),
('nts-002', 'usr-002', true,  false, true,  true,  true,  true,  true,  NOW() - INTERVAL '175 days', NOW() - INTERVAL '2 days'),
('nts-003', 'usr-003', true,  true,  true,  true,  false, true,  true,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('nts-004', 'usr-004', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '165 days', NOW() - INTERVAL '3 days'),
('nts-005', 'usr-005', false, true,  true,  false, false, false, true,  NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('nts-006', 'usr-006', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '155 days', NOW() - INTERVAL '5 days'),
('nts-007', 'usr-007', true,  false, true,  true,  true,  true,  true,  NOW() - INTERVAL '150 days', NOW() - INTERVAL '2 days'),
('nts-008', 'usr-008', true,  true,  true,  true,  true,  true,  false, NOW() - INTERVAL '145 days', NOW() - INTERVAL '1 day'),
('nts-009', 'usr-009', false, true,  false, false, false, false, false, NOW() - INTERVAL '140 days', NOW() - INTERVAL '4 days'),
('nts-010', 'usr-010', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('nts-011', 'usr-011', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '130 days', NOW() - INTERVAL '2 days'),
('nts-012', 'usr-012', true,  false, true,  true,  true,  true,  true,  NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('nts-013', 'usr-013', true,  true,  false, true,  false, false, false, NOW() - INTERVAL '120 days', NOW() - INTERVAL '6 days'),
('nts-014', 'usr-014', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '115 days', NOW() - INTERVAL '3 days'),
('nts-015', 'usr-015', true,  false, true,  false, true,  true,  true,  NOW() - INTERVAL '110 days', NOW() - INTERVAL '7 days'),
('nts-016', 'usr-016', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '105 days', NOW() - INTERVAL '2 days'),
('nts-017', 'usr-017', false, false, false, false, false, false, false, NOW() - INTERVAL '100 days', NOW() - INTERVAL '1 day'),
('nts-018', 'usr-018', true,  false, true,  true,  true,  true,  true,  NOW() - INTERVAL '95 days',  NOW() - INTERVAL '10 days'),
('nts-019', 'usr-019', true,  true,  false, false, false, false, false, NOW() - INTERVAL '90 days',  NOW() - INTERVAL '1 day'),
('nts-020', 'usr-020', true,  true,  true,  true,  true,  true,  true,  NOW() - INTERVAL '85 days',  NOW() - INTERVAL '2 days');

-- 3. BẢNG: notification.user_device_tokens (20 records)
INSERT INTO notification.user_device_tokens (token_id, user_id, device_token, platform, is_active, created_at, updated_at) VALUES
('dv-001',  'usr-001', 'ExponentPushToken[xxxxxxxx001]', 'IOS',     true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-002',  'usr-002', 'ExponentPushToken[xxxxxxxx002]', 'ANDROID', true,  NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('dv-003',  'usr-003', 'web_push_token_003_chrome_xxx', 'WEB',     true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-004',  'usr-004', 'ExponentPushToken[xxxxxxxx004]', 'IOS',     true,  NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days'),
('dv-005',  'usr-005', 'ExponentPushToken[xxxxxxxx005]', 'ANDROID', true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-006',  'usr-006', 'ExponentPushToken[xxxxxxxx006]', 'IOS',     true,  NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days'),
('dv-007',  'usr-007', 'ExponentPushToken[xxxxxxxx007]', 'ANDROID', true,  NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('dv-008',  'usr-008', 'web_push_token_008_firefox_xxx','WEB',     true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-009',  'usr-009', 'ExponentPushToken[xxxxxxxx009]', 'IOS',     false, NOW() - INTERVAL '30 days', NOW() - INTERVAL '25 days'),
('dv-010',  'usr-010', 'ExponentPushToken[xxxxxxxx010]', 'ANDROID', true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-011',  'usr-011', 'web_push_token_011_chrome_xxx', 'WEB',     true,  NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('dv-012',  'usr-012', 'ExponentPushToken[xxxxxxxx012]', 'IOS',     true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-013',  'usr-013', 'ExponentPushToken[xxxxxxxx013]', 'ANDROID', true,  NOW() - INTERVAL '6 days',  NOW() - INTERVAL '6 days'),
('dv-014',  'usr-014', 'ExponentPushToken[xxxxxxxx014]', 'IOS',     true,  NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days'),
('dv-015',  'usr-015', 'web_push_token_015_chrome_xxx', 'WEB',     true,  NOW() - INTERVAL '7 days',  NOW() - INTERVAL '7 days'),
('dv-016',  'usr-016', 'ExponentPushToken[xxxxxxxx016]', 'ANDROID', true,  NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('dv-017',  'usr-017', 'ExponentPushToken[xxxxxxxx017]', 'IOS',     true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-018',  'usr-018', 'ExponentPushToken[xxxxxxxx018]', 'ANDROID', true,  NOW() - INTERVAL '10 days', NOW() - INTERVAL '10 days'),
('dv-019',  'usr-019', 'web_push_token_019_edge_xxx',   'WEB',     true,  NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('dv-020',  'usr-020', 'ExponentPushToken[xxxxxxxx020]', 'IOS',     true,  NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days');

-- 4. BẢNG: notification.notification_delivery_logs (20 records)
INSERT INTO notification.notification_delivery_logs (log_id, notification_id, channel, status, sent_at, error_message, created_at, updated_at) VALUES
('ndl-001', 'ntf-001', 'PUSH',   'SENT',    NOW() - INTERVAL '5 days',    NULL, NOW() - INTERVAL '5 days',   NOW() - INTERVAL '5 days'),
('ndl-002', 'ntf-001', 'IN_APP', 'SENT',    NOW() - INTERVAL '5 days',    NULL, NOW() - INTERVAL '5 days',   NOW() - INTERVAL '5 days'),
('ndl-003', 'ntf-002', 'PUSH',   'SENT',    NOW() - INTERVAL '169 days',  NULL, NOW() - INTERVAL '169 days', NOW() - INTERVAL '169 days'),
('ndl-004', 'ntf-004', 'PUSH',   'SENT',    NOW() - INTERVAL '159 days',  NULL, NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('ndl-005', 'ntf-004', 'EMAIL',  'SENT',    NOW() - INTERVAL '159 days',  NULL, NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('ndl-006', 'ntf-006', 'PUSH',   'SENT',    NOW() - INTERVAL '1 hour',    NULL, NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '1 hour'),
('ndl-007', 'ntf-007', 'PUSH',   'SENT',    NOW() - INTERVAL '159 days',  NULL, NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('ndl-008', 'ntf-009', 'PUSH',   'SENT',    NOW() - INTERVAL '50 days',   NULL, NOW() - INTERVAL '50 days',  NOW() - INTERVAL '50 days'),
('ndl-009', 'ntf-009', 'EMAIL',  'FAILED',  NULL, 'SMTP connection timeout', NOW() - INTERVAL '50 days',  NOW() - INTERVAL '50 days'),
('ndl-010', 'ntf-010', 'PUSH',   'SENT',    NOW() - INTERVAL '135 days',  NULL, NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('ndl-011', 'ntf-012', 'PUSH',   'SENT',    NOW() - INTERVAL '133 days',  NULL, NOW() - INTERVAL '133 days', NOW() - INTERVAL '133 days'),
('ndl-012', 'ntf-014', 'PUSH',   'SENT',    NOW() - INTERVAL '2 hours',   NULL, NOW() - INTERVAL '2 hours',  NOW() - INTERVAL '2 hours'),
('ndl-013', 'ntf-015', 'PUSH',   'SENT',    NOW() - INTERVAL '149 days',  NULL, NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('ndl-014', 'ntf-018', 'PUSH',   'SENT',    NOW() - INTERVAL '89 days',   NULL, NOW() - INTERVAL '89 days',  NOW() - INTERVAL '89 days'),
('ndl-015', 'ntf-018', 'IN_APP', 'SENT',    NOW() - INTERVAL '89 days',   NULL, NOW() - INTERVAL '89 days',  NOW() - INTERVAL '89 days'),
('ndl-016', 'ntf-021', 'PUSH',   'PENDING', NULL, NULL, NOW() - INTERVAL '94 days',  NOW() - INTERVAL '94 days'),
('ndl-017', 'ntf-022', 'PUSH',   'SENT',    NOW() - INTERVAL '119 days',  NULL, NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('ndl-018', 'ntf-023', 'PUSH',   'SENT',    NOW() - INTERVAL '180 days',  NULL, NOW() - INTERVAL '180 days', NOW() - INTERVAL '180 days'),
('ndl-019', 'ntf-024', 'PUSH',   'SENT',    NOW() - INTERVAL '3 days',    NULL, NOW() - INTERVAL '3 days',   NOW() - INTERVAL '3 days'),
('ndl-020', 'ntf-025', 'IN_APP', 'SENT',    NOW() - INTERVAL '144 days',  NULL, NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days');

-- ============================================================
-- SCHEMA: ADVERTISEMENT
-- ============================================================

-- 5. BẢNG: advertisement.advertisements (10 records)
INSERT INTO advertisement.advertisements (ad_id, advertiser_id, title, description, media_url, landing_url, status, budget, start_date, end_date, created_at, updated_at) VALUES
('ad-001', 'usr-017', 'TechViet Solutions - Tuyen Dung IT', 'Chung toi dang tuyen dev backend, frontend, fullstack. Muc luong canh tranh, lam viec hyb.', 'https://picsum.photos/seed/ad1/800/400', 'https://techviet.vn/careers', 'ACTIVE', 50000000, '2026-09-01', '2026-11-30', NOW() - INTERVAL '35 days', NOW() - INTERVAL '1 day'),
('ad-002', 'usr-005', 'EduViet - Hoc online cung AI', 'Nen tang giao duc thong minh danh cho hoc sinh THPT. Thu mien phi 30 ngay!', 'https://picsum.photos/seed/ad2/800/400', 'https://eduviet.vn', 'ACTIVE', 30000000, '2026-09-15', '2026-12-15', NOW() - INTERVAL '22 days', NOW() - INTERVAL '2 days'),
('ad-003', 'usr-006', 'LanHuong Eats - Giao do an tai nha', 'Mon ngon tu nhung quan an uy tin, giao tan cua. Giam 20% cho lan dau su dung!', 'https://picsum.photos/seed/ad3/800/400', 'https://lanhuongeats.com', 'ACTIVE', 10000000, '2026-10-01', '2026-10-31', NOW() - INTERVAL '6 days', NOW() - INTERVAL '1 day'),
('ad-004', 'usr-013', 'Nha Hang Phuong Nam - Dat ban online', 'Am thuc Viet Nam chinh thong. Uu dai 15% khi dat ban qua app. Phuc vu nhanh, gia tot.', 'https://picsum.photos/seed/ad4/800/400', 'https://phuongnam-restaurant.vn', 'ACTIVE', 15000000, '2026-09-01', '2026-12-01', NOW() - INTERVAL '35 days', NOW() - INTERVAL '3 days'),
('ad-005', 'usr-015', 'Mai Photography - Anh Cuoi Cap', 'Chuyen chup anh cuoi, phong su cuoi cap tai HCM va ca nuoc. Gia tu 15 trieu.', 'https://picsum.photos/seed/ad5/800/400', 'https://maiphotography.vn', 'ACTIVE', 8000000, '2026-10-01', '2026-11-30', NOW() - INTERVAL '6 days', NOW() - INTERVAL '7 days'),
('ad-006', 'usr-017', 'TechViet Academy - Khoa Hoc Online', 'Khoa hoc lap trinh cho nguoi di lam. 6 thang ra nghe, cam ket viec lam.', 'https://picsum.photos/seed/ad6/800/400', 'https://academy.techviet.vn', 'PAUSED', 25000000, '2026-08-01', '2026-10-31', NOW() - INTERVAL '65 days', NOW() - INTERVAL '5 days'),
('ad-007', 'usr-020', 'Phong Kham Tam Ly Ha Noi - Tham Van', 'Dich vu tham van tam ly chuyen nghiep, bao mat. Dat lich online de dang.', 'https://picsum.photos/seed/ad7/800/400', 'https://tamlyxanh.vn', 'ACTIVE', 5000000, '2026-10-01', '2026-10-31', NOW() - INTERVAL '6 days', NOW() - INTERVAL '2 days'),
('ad-008', 'usr-014', 'Vingroup - Du An Vinhomes 2026', 'Can ho cao cap tai trung tam thanh pho. Gia chi tu 3 ty dong. Tra gop 0% trong 12 thang.', 'https://picsum.photos/seed/ad8/800/400', 'https://vinhomes.vn', 'ACTIVE', 200000000, '2026-01-01', '2026-12-31', NOW() - INTERVAL '270 days', NOW() - INTERVAL '1 day'),
('ad-009', 'usr-005', 'EduViet Pro - Goi Premium', 'Nang cap len goi Premium de truy cap khong gioi han tai lieu va AI tutor.', 'https://picsum.photos/seed/ad9/800/400', 'https://eduviet.vn/premium', 'DRAFT', 20000000, '2026-11-01', '2026-12-31', NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),
('ad-010', 'usr-017', 'TechViet - Giai Phap Phan Mem Doanh Nghiep', 'ERP, CRM, HRM tich hop. Mien phi tu van va demo. Hang tram doanh nghiep tin tuong.', 'https://picsum.photos/seed/ad10/800/400', 'https://techviet.vn/enterprise', 'ENDED', 100000000, '2026-01-01', '2026-09-30', NOW() - INTERVAL '270 days', NOW() - INTERVAL '7 days');

-- 6. BẢNG: advertisement.advertisement_targeting (10 records)
INSERT INTO advertisement.advertisement_targeting (targeting_id, ad_id, min_age, max_age, genders, locations, interests, created_at, updated_at) VALUES
('tgt-001', 'ad-001', 20, 40, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh','Ha Noi','Da Nang'], ARRAY['Cong nghe','Lap trinh','IT'], NOW() - INTERVAL '35 days', NOW() - INTERVAL '1 day'),
('tgt-002', 'ad-002', 15, 22, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh','Ha Noi','Can Tho','Da Nang'], ARRAY['Giao duc','Hoc tap','THPT'], NOW() - INTERVAL '22 days', NOW() - INTERVAL '2 days'),
('tgt-003', 'ad-003', 18, 40, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh'], ARRAY['Am thuc','Do an','Giao do an'], NOW() - INTERVAL '6 days', NOW() - INTERVAL '1 day'),
('tgt-004', 'ad-004', 20, 55, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh'], ARRAY['Am thuc','Nha hang','An uong'], NOW() - INTERVAL '35 days', NOW() - INTERVAL '3 days'),
('tgt-005', 'ad-005', 22, 40, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh','Binh Duong','Dong Nai'], ARRAY['Cuoi hoi','Anh cuoi','Gia dinh'], NOW() - INTERVAL '6 days', NOW() - INTERVAL '7 days'),
('tgt-006', 'ad-006', 22, 45, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh','Ha Noi'], ARRAY['Cong nghe','IT','Lap trinh','Phat trien ban than'], NOW() - INTERVAL '65 days', NOW() - INTERVAL '5 days'),
('tgt-007', 'ad-007', 18, 50, ARRAY['MALE','FEMALE'], ARRAY['Ha Noi'], ARRAY['Suc khoe','Tam ly','Phat trien ban than'], NOW() - INTERVAL '6 days', NOW() - INTERVAL '2 days'),
('tgt-008', 'ad-008', 25, 55, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh','Ha Noi','Da Nang'], ARRAY['Bat dong san','Dau tu','Tai chinh'], NOW() - INTERVAL '270 days', NOW() - INTERVAL '1 day'),
('tgt-009', 'ad-009', 15, 25, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh','Ha Noi','Da Nang','Can Tho'], ARRAY['Giao duc','Hoc tap'], NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),
('tgt-010', 'ad-010', 30, 60, ARRAY['MALE','FEMALE'], ARRAY['TP. Ho Chi Minh','Ha Noi'], ARRAY['Kinh doanh','Doanh nghiep','Cong nghe','ERP'], NOW() - INTERVAL '270 days', NOW() - INTERVAL '7 days');

-- 7. BẢNG: advertisement.advertisement_stats (10 records)
INSERT INTO advertisement.advertisement_stats (stat_id, ad_id, impressions, clicks, spend, created_at, updated_at) VALUES
('sts-001', 'ad-001', 125000, 3200, 12500000, NOW() - INTERVAL '35 days', NOW() - INTERVAL '1 day'),
('sts-002', 'ad-002', 89000,  2100, 8900000,  NOW() - INTERVAL '22 days', NOW() - INTERVAL '2 days'),
('sts-003', 'ad-003', 15000,  850,  1500000,  NOW() - INTERVAL '6 days',  NOW() - INTERVAL '1 day'),
('sts-004', 'ad-004', 98000,  3500, 9800000,  NOW() - INTERVAL '35 days', NOW() - INTERVAL '3 days'),
('sts-005', 'ad-005', 12000,  450,  960000,   NOW() - INTERVAL '6 days',  NOW() - INTERVAL '7 days'),
('sts-006', 'ad-006', 67000,  1900, 16750000, NOW() - INTERVAL '65 days', NOW() - INTERVAL '5 days'),
('sts-007', 'ad-007', 8500,   320,  850000,   NOW() - INTERVAL '6 days',  NOW() - INTERVAL '2 days'),
('sts-008', 'ad-008', 450000, 12500, 89000000, NOW() - INTERVAL '270 days', NOW() - INTERVAL '1 day'),
('sts-009', 'ad-009', 0,      0,    0,         NOW() - INTERVAL '1 day',  NOW() - INTERVAL '1 day'),
('sts-010', 'ad-010', 380000, 9200, 97500000, NOW() - INTERVAL '270 days', NOW() - INTERVAL '7 days');

-- 8. BẢNG: advertisement.advertisement_impressions (20 records)
INSERT INTO advertisement.advertisement_impressions (impression_id, ad_id, user_id, is_clicked, shown_at, created_at, updated_at) VALUES
('imp-001', 'ad-001', 'usr-001', false, NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
('imp-002', 'ad-001', 'usr-003', true,  NOW() - INTERVAL '28 days', NOW() - INTERVAL '28 days', NOW() - INTERVAL '28 days'),
('imp-003', 'ad-001', 'usr-007', false, NOW() - INTERVAL '25 days', NOW() - INTERVAL '25 days', NOW() - INTERVAL '25 days'),
('imp-004', 'ad-002', 'usr-004', true,  NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days'),
('imp-005', 'ad-002', 'usr-007', false, NOW() - INTERVAL '18 days', NOW() - INTERVAL '18 days', NOW() - INTERVAL '18 days'),
('imp-006', 'ad-003', 'usr-001', true,  NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days'),
('imp-007', 'ad-003', 'usr-002', false, NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days'),
('imp-008', 'ad-004', 'usr-002', false, NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
('imp-009', 'ad-004', 'usr-006', true,  NOW() - INTERVAL '25 days', NOW() - INTERVAL '25 days', NOW() - INTERVAL '25 days'),
('imp-010', 'ad-005', 'usr-010', true,  NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days'),
('imp-011', 'ad-005', 'usr-014', false, NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days'),
('imp-012', 'ad-007', 'usr-004', false, NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days'),
('imp-013', 'ad-007', 'usr-016', true,  NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days'),
('imp-014', 'ad-008', 'usr-001', false, NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('imp-015', 'ad-008', 'usr-009', true,  NOW() - INTERVAL '95 days',  NOW() - INTERVAL '95 days',  NOW() - INTERVAL '95 days'),
('imp-016', 'ad-001', 'usr-011', true,  NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days'),
('imp-017', 'ad-002', 'usr-016', false, NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days'),
('imp-018', 'ad-004', 'usr-020', false, NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days'),
('imp-019', 'ad-008', 'usr-017', true,  NOW() - INTERVAL '80 days',  NOW() - INTERVAL '80 days',  NOW() - INTERVAL '80 days'),
('imp-020', 'ad-001', 'usr-019', false, NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days', NOW() - INTERVAL '15 days');

-- ============================================================
-- SCHEMA: AI_DATA
-- ============================================================

-- 9. BẢNG: ai_data.ai_datasets (5 records)
INSERT INTO ai_data.ai_datasets (dataset_id, name, description, type, record_count, created_at, updated_at) VALUES
('ds-001', 'Viet Posts Sentiment V1', 'Tap du lieu bai dang mang xa hoi tieng Viet phan tich cam xuc - 50k mau', 'SENTIMENT', 50000, NOW() - INTERVAL '200 days', NOW() - INTERVAL '30 days'),
('ds-002', 'User Behavior HCM Q3-2026', 'Log hanh vi nguoi dung tai TP.HCM quy 3 nam 2026', 'BEHAVIOR',  1200000, NOW() - INTERVAL '90 days', NOW() - INTERVAL '1 day'),
('ds-003', 'Dating Swipe History V2', 'Lich su swipe cua nguoi dung tren tinh nang hen ho', 'DATING_ML', 500000, NOW() - INTERVAL '180 days', NOW() - INTERVAL '7 days'),
('ds-004', 'Content Moderation VN', 'Tap du lieu kiem duyet noi dung tieng Viet - vi pham va an toan', 'MODERATION', 30000, NOW() - INTERVAL '150 days', NOW() - INTERVAL '14 days'),
('ds-005', 'Friend Recommendation Graph', 'Do thi mang xa hoi de goi y ban be theo thuat toan GNN', 'GRAPH_ML', 800000, NOW() - INTERVAL '120 days', NOW() - INTERVAL '3 days');

-- 10. BẢNG: ai_data.ai_model_versions (5 records)
INSERT INTO ai_data.ai_model_versions (model_version_id, model_name, version, description, status, created_at, updated_at) VALUES
('mdl-001', 'content_moderator',     'v1.2.0', 'Mo hinh kiem duyet noi dung tieng Viet dua tren BERT da fine-tune', 'READY',       NOW() - INTERVAL '120 days', NOW() - INTERVAL '14 days'),
('mdl-002', 'sentiment_analyzer',    'v2.1.0', 'Phan tich cam xuc van ban tieng Viet - 3 lop: tich cuc, trung tinh, tieu cuc', 'READY',       NOW() - INTERVAL '100 days', NOW() - INTERVAL '7 days'),
('mdl-003', 'friend_recommender',    'v1.0.0', 'Goi y ban be dua tren GNN + hanh vi nguoi dung', 'READY',       NOW() - INTERVAL '90 days',  NOW() - INTERVAL '3 days'),
('mdl-004', 'dating_matcher',        'v3.0.0', 'Mo hinh matching tren tinh nang hen ho - collaborative filtering', 'TRAINING',    NOW() - INTERVAL '30 days',  NOW() - INTERVAL '1 day'),
('mdl-005', 'content_ranker',        'v0.9.0', 'Sap xep noi dung feed theo dien toan nguoi dung', 'DEPRECATED',  NOW() - INTERVAL '200 days', NOW() - INTERVAL '90 days');

-- 11. BẢNG: ai_data.ai_training_runs (5 records)
INSERT INTO ai_data.ai_training_runs (run_id, model_version_id, dataset_id, status, started_at, ended_at, metrics, created_at, updated_at) VALUES
('run-001', 'mdl-001', 'ds-004', 'COMPLETED', NOW() - INTERVAL '125 days', NOW() - INTERVAL '120 days', '{"accuracy":0.94,"f1_score":0.92,"precision":0.93,"recall":0.91}', NOW() - INTERVAL '125 days', NOW() - INTERVAL '120 days'),
('run-002', 'mdl-002', 'ds-001', 'COMPLETED', NOW() - INTERVAL '105 days', NOW() - INTERVAL '100 days', '{"accuracy":0.89,"f1_score":0.87,"auc_roc":0.92}', NOW() - INTERVAL '105 days', NOW() - INTERVAL '100 days'),
('run-003', 'mdl-003', 'ds-005', 'COMPLETED', NOW() - INTERVAL '95 days',  NOW() - INTERVAL '90 days',  '{"ndcg_at_10":0.76,"hit_rate_at_5":0.68,"map":0.71}', NOW() - INTERVAL '95 days',  NOW() - INTERVAL '90 days'),
('run-004', 'mdl-004', 'ds-003', 'RUNNING',   NOW() - INTERVAL '2 days',   NULL,                        NULL,  NOW() - INTERVAL '30 days', NOW() - INTERVAL '1 day'),
('run-005', 'mdl-001', 'ds-004', 'FAILED',    NOW() - INTERVAL '140 days', NOW() - INTERVAL '139 days', '{"error":"OOM_ERROR","epoch":3}', NOW() - INTERVAL '140 days', NOW() - INTERVAL '139 days');

-- 12. BẢNG: ai_data.report_categories (10 records)
INSERT INTO ai_data.report_categories (category_id, name, description, created_at, updated_at) VALUES
('cat-001', 'Noi dung khieu dam', 'Hinh anh hoac van ban co tinh khieu dam khong phu hop', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-002', 'Quay roi sach nhieu', 'Hanh vi quay roi, nhan tin khuay nhieu lien tuc', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-003', 'Thong tin sai lech', 'Tin tuc gia, thong tin khong chinh xac co the gay hai', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-004', 'Gian lan lua dao', 'Cac hanh vi lua dao, gian lan, scam qua mang', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-005', 'Bao luc bao hat', 'Noi dung co tinh bao luc, bao hat hoac khung khiep', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-006', 'Ngon ngu thu han', 'Ngon ngu gay thu han theo chung toc, gioi tinh, ton giao', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-007', 'Vi pham ban quyen', 'Noi dung vi pham ban quyen, so huu tri tue', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-008', 'Tai khoan gia mao', 'Tai khoan gia mao danh tinh nguoi khac', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-009', 'Spam quang cao', 'Gui spam, quang cao khong duoc yeu cau lien tuc', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days'),
('cat-010', 'Noi dung khac', 'Cac vi pham khac chua duoc phan loai', NOW() - INTERVAL '200 days', NOW() - INTERVAL '200 days');

-- 13. BẢNG: ai_data.trust_scores (20 records)
INSERT INTO ai_data.trust_scores (score_id, user_id, score, level, created_at, updated_at) VALUES
('ts-001', 'usr-001', 98.5, 'HIGH',   NOW() - INTERVAL '180 days', NOW() - INTERVAL '1 day'),
('ts-002', 'usr-002', 97.0, 'HIGH',   NOW() - INTERVAL '175 days', NOW() - INTERVAL '2 days'),
('ts-003', 'usr-003', 99.0, 'HIGH',   NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('ts-004', 'usr-004', 96.5, 'HIGH',   NOW() - INTERVAL '165 days', NOW() - INTERVAL '3 days'),
('ts-005', 'usr-005', 99.5, 'HIGH',   NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('ts-006', 'usr-006', 98.0, 'HIGH',   NOW() - INTERVAL '155 days', NOW() - INTERVAL '5 days'),
('ts-007', 'usr-007', 85.0, 'MEDIUM', NOW() - INTERVAL '150 days', NOW() - INTERVAL '2 days'),
('ts-008', 'usr-008', 97.5, 'HIGH',   NOW() - INTERVAL '145 days', NOW() - INTERVAL '1 day'),
('ts-009', 'usr-009', 99.0, 'HIGH',   NOW() - INTERVAL '140 days', NOW() - INTERVAL '4 days'),
('ts-010', 'usr-010', 96.0, 'HIGH',   NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('ts-011', 'usr-011', 98.5, 'HIGH',   NOW() - INTERVAL '130 days', NOW() - INTERVAL '2 days'),
('ts-012', 'usr-012', 97.0, 'HIGH',   NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('ts-013', 'usr-013', 95.0, 'HIGH',   NOW() - INTERVAL '120 days', NOW() - INTERVAL '6 days'),
('ts-014', 'usr-014', 97.5, 'HIGH',   NOW() - INTERVAL '115 days', NOW() - INTERVAL '3 days'),
('ts-015', 'usr-015', 96.5, 'HIGH',   NOW() - INTERVAL '110 days', NOW() - INTERVAL '7 days'),
('ts-016', 'usr-016', 94.0, 'HIGH',   NOW() - INTERVAL '105 days', NOW() - INTERVAL '2 days'),
('ts-017', 'usr-017', 99.5, 'HIGH',   NOW() - INTERVAL '100 days', NOW() - INTERVAL '1 day'),
('ts-018', 'usr-018', 72.0, 'MEDIUM', NOW() - INTERVAL '95 days',  NOW() - INTERVAL '10 days'),
('ts-019', 'usr-019', 98.0, 'HIGH',   NOW() - INTERVAL '90 days',  NOW() - INTERVAL '1 day'),
('ts-020', 'usr-020', 97.0, 'HIGH',   NOW() - INTERVAL '85 days',  NOW() - INTERVAL '2 days');

-- 14. BẢNG: ai_data.user_reports (10 records)
INSERT INTO ai_data.user_reports (report_id, reporter_id, reported_id, content_type, content_id, category_id, description, status, created_at, updated_at) VALUES
('rpt-001', 'usr-001', 'usr-018', 'USER',    'usr-018',  'cat-009', 'Tai khoan nay spam tin nhan quang cao khong lien quan trong nhom', 'RESOLVED',  NOW() - INTERVAL '90 days', NOW() - INTERVAL '85 days'),
('rpt-002', 'usr-006', 'usr-018', 'POST',    'post-025', 'cat-003', 'Bai viet co thong tin sai lech ve san pham', 'DISMISSED', NOW() - INTERVAL '80 days', NOW() - INTERVAL '75 days'),
('rpt-003', 'usr-009', 'usr-015', 'USER',    'usr-015',  'cat-008', 'Nghi ngo tai khoan gia mao bac si', 'REVIEWED',  NOW() - INTERVAL '70 days', NOW() - INTERVAL '65 days'),
('rpt-004', 'usr-002', NULL,      'POST',    'post-007', 'cat-001', 'Bai viet co hinh anh khong phu hop', 'PENDING',   NOW() - INTERVAL '60 days', NOW() - INTERVAL '60 days'),
('rpt-005', 'usr-008', 'usr-018', 'COMMENT', 'cmt-007',  'cat-006', 'Binh luan su dung ngon ngu thu han', 'PENDING',   NOW() - INTERVAL '50 days', NOW() - INTERVAL '50 days'),
('rpt-006', 'usr-011', 'usr-007', 'USER',    'usr-007',  'cat-002', 'Nguoi dung nay quay roi minh qua tin nhan lien tuc', 'RESOLVED',  NOW() - INTERVAL '45 days', NOW() - INTERVAL '40 days'),
('rpt-007', 'usr-014', NULL,      'POST',    'post-019', 'cat-007', 'Bai viet su dung hinh anh co ban quyen', 'PENDING',   NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
('rpt-008', 'usr-017', 'usr-016', 'USER',    'usr-016',  'cat-004', 'Tai khoan lua dao ban hang online', 'REVIEWED',  NOW() - INTERVAL '20 days', NOW() - INTERVAL '15 days'),
('rpt-009', 'usr-020', NULL,      'POST',    'post-013', 'cat-005', 'Mo ta khong chinh xac ve cach lam mon an', 'DISMISSED', NOW() - INTERVAL '10 days', NOW() - INTERVAL '7 days'),
('rpt-010', 'usr-003', 'usr-018', 'COMMENT', 'cmt-013',  'cat-002', 'Comment spam link la vao tin nhan', 'PENDING',   NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days');

-- 15. BẢNG: ai_data.ai_censorship_logs (10 records)
INSERT INTO ai_data.ai_censorship_logs (log_id, content_type, content_id, user_id, result, confidence, reason, created_at, updated_at) VALUES
('csl-001', 'POST',    'post-001', 'usr-001', 'SAFE',    0.98, NULL, NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('csl-002', 'POST',    'post-007', 'usr-007', 'FLAGGED', 0.72, 'Noi dung game co the gay nghin', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('csl-003', 'COMMENT', 'cmt-007', 'usr-016', 'SAFE',    0.95, NULL, NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('csl-004', 'POST',    'post-013', 'usr-013', 'SAFE',    0.97, NULL, NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('csl-005', 'MESSAGE', 'msg-001', 'usr-001', 'SAFE',    0.99, NULL, NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('csl-006', 'POST',    'post-019', 'usr-016', 'SAFE',    0.91, NULL, NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('csl-007', 'COMMENT', 'cmt-015', 'usr-011', 'SAFE',    0.96, NULL, NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('csl-008', 'MESSAGE', 'msg-024', 'usr-002', 'SAFE',    0.98, NULL, NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('csl-009', 'POST',    'post-022', 'usr-009', 'SAFE',    0.99, NULL, NOW() - INTERVAL '105 days', NOW() - INTERVAL '105 days'),
('csl-010', 'COMMENT', 'cmt-006', 'usr-013', 'FLAGGED', 0.65, 'Noi dung co the tranh luan ve am thuc vung mien', NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days');

-- 16. BẢNG: ai_data.sentiment_analysis_logs (10 records)
INSERT INTO ai_data.sentiment_analysis_logs (log_id, content_type, content_id, sentiment, score, created_at, updated_at) VALUES
('sal-001', 'POST',    'post-005', 'POSITIVE', 0.94, NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('sal-002', 'POST',    'post-009', 'POSITIVE', 0.92, NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('sal-003', 'COMMENT', 'cmt-003', 'POSITIVE', 0.89, NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('sal-004', 'POST',    'post-020', 'POSITIVE', 0.87, NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days'),
('sal-005', 'COMMENT', 'cmt-008', 'POSITIVE', 0.91, NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('sal-006', 'POST',    'post-022', 'POSITIVE', 0.95, NOW() - INTERVAL '105 days', NOW() - INTERVAL '105 days'),
('sal-007', 'COMMENT', 'cmt-007', 'NEUTRAL',  0.55, NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('sal-008', 'POST',    'post-021', 'POSITIVE', 0.96, NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days'),
('sal-009', 'COMMENT', 'cmt-006', 'NEUTRAL',  0.48, NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('sal-010', 'POST',    'post-016', 'POSITIVE', 0.88, NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days');

-- 17. BẢNG: ai_data.search_logs (20 records)
INSERT INTO ai_data.search_logs (log_id, user_id, query, result_count, created_at, updated_at) VALUES
('sl-001', 'usr-001', 'quan ca phe dep HCM',         15, NOW() - INTERVAL '5 days',   NOW() - INTERVAL '5 days'),
('sl-002', 'usr-002', 'hoa mi thuat Ha Noi',          8,  NOW() - INTERVAL '4 days',   NOW() - INTERVAL '4 days'),
('sl-003', 'usr-003', 'nodejs microservice tutorial', 42, NOW() - INTERVAL '3 days',   NOW() - INTERVAL '3 days'),
('sl-004', 'usr-004', 'y khoa can Tho hoc bong',      5,  NOW() - INTERVAL '7 days',   NOW() - INTERVAL '7 days'),
('sl-005', 'usr-005', 'startup funding Vietnam 2026', 28, NOW() - INTERVAL '2 days',   NOW() - INTERVAL '2 days'),
('sl-006', 'usr-006', 'banh mi ngon Ha Noi',          35, NOW() - INTERVAL '1 day',    NOW() - INTERVAL '1 day'),
('sl-007', 'usr-007', 'LMHT Diamond tips',            22, NOW() - INTERVAL '6 days',   NOW() - INTERVAL '6 days'),
('sl-008', 'usr-008', 'luyen thi IELTS writing',      18, NOW() - INTERVAL '3 days',   NOW() - INTERVAL '3 days'),
('sl-009', 'usr-009', 'chuyen khoa tim mach HCM',     7,  NOW() - INTERVAL '10 days',  NOW() - INTERVAL '10 days'),
('sl-010', 'usr-010', 'thiet ke kien truc noi that',  31, NOW() - INTERVAL '2 days',   NOW() - INTERVAL '2 days'),
('sl-011', 'usr-011', 'python NLP vietnamese',        45, NOW() - INTERVAL '5 days',   NOW() - INTERVAL '5 days'),
('sl-012', 'usr-012', 'graphic design freelance VN',  19, NOW() - INTERVAL '4 days',   NOW() - INTERVAL '4 days'),
('sl-013', 'usr-013', 'nguyen lieu banh mi VN',       12, NOW() - INTERVAL '3 days',   NOW() - INTERVAL '3 days'),
('sl-014', 'usr-014', 'digital marketing course',     38, NOW() - INTERVAL '1 day',    NOW() - INTERVAL '1 day'),
('sl-015', 'usr-015', 'chup anh ngoai troi Mui Ne',   9,  NOW() - INTERVAL '2 days',   NOW() - INTERVAL '2 days'),
('sl-016', 'usr-016', 'xu huong thoi trang thu dong', 27, NOW() - INTERVAL '1 day',    NOW() - INTERVAL '1 day'),
('sl-017', 'usr-017', 'ERP system cho doanh nghiep',  14, NOW() - INTERVAL '5 days',   NOW() - INTERVAL '5 days'),
('sl-018', 'usr-018', 'lich stream TikTok hieu qua',  21, NOW() - INTERVAL '3 days',   NOW() - INTERVAL '3 days'),
('sl-019', 'usr-019', 'luat bao ve nguoi tieu dung',  6,  NOW() - INTERVAL '7 days',   NOW() - INTERVAL '7 days'),
('sl-020', 'usr-020', 'thien dinh giam stress hieu qua', 33, NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days');

-- 18. BẢNG: ai_data.user_behavior_logs (20 records)
INSERT INTO ai_data.user_behavior_logs (log_id, user_id, action, entity_type, entity_id, metadata, created_at, updated_at) VALUES
('bl-001', 'usr-001', 'VIEW_POST',        'POST',    'post-006', '{"duration_ms":15000,"scroll_depth":0.85}', NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days'),
('bl-002', 'usr-001', 'LIKE_POST',        'POST',    'post-009', '{"reaction_type":"LOVE"}', NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days'),
('bl-003', 'usr-001', 'VIEW_PROFILE',     'USER',    'usr-006',  '{"source":"feed"}', NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days'),
('bl-004', 'usr-002', 'VIEW_POST',        'POST',    'post-015', '{"duration_ms":25000,"scroll_depth":1.0}', NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days'),
('bl-005', 'usr-002', 'SAVE_POST',        'POST',    'post-015', '{"collection":"Anh dep"}', NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days'),
('bl-006', 'usr-003', 'SEND_MESSAGE',     'CONV',    'conv-011', '{"message_length":45}', NOW() - INTERVAL '30 mins', NOW() - INTERVAL '30 mins'),
('bl-007', 'usr-004', 'VIEW_DATING_PROF', 'USER',    'usr-003',  '{"source":"discover"}', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('bl-008', 'usr-005', 'SWIPE_RIGHT',      'USER',    'usr-014',  '{"score":0.87}', NOW() - INTERVAL '143 days', NOW() - INTERVAL '143 days'),
('bl-009', 'usr-006', 'COMMENT_POST',     'POST',    'post-006', '{"comment_length":48}', NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('bl-010', 'usr-007', 'JOIN_GROUP',       'CONV',    'conv-011', '{"invite_source":"friend"}', NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('bl-011', 'usr-008', 'VIEW_STORY',       'STORY',   'str-001',  '{"source":"top_bar"}', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
('bl-012', 'usr-009', 'VIEW_POST',        'POST',    'post-020', '{"duration_ms":30000}', NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('bl-013', 'usr-010', 'SHARE_POST',       'POST',    'post-015', '{"platform":"internal"}', NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('bl-014', 'usr-011', 'STAR_REPO',        'POST',    'post-025', '{"source":"notification"}', NOW() - INTERVAL '89 days', NOW() - INTERVAL '89 days'),
('bl-015', 'usr-012', 'SEARCH',           NULL,      NULL,       '{"query":"graphic design freelance VN","result_count":19}', NOW() - INTERVAL '4 days', NOW() - INTERVAL '4 days'),
('bl-016', 'usr-013', 'CREATE_POST',      'POST',    'post-023', '{"has_media":true}', NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('bl-017', 'usr-014', 'VIEW_AD',          'AD',      'ad-002',   '{"is_clicked":false,"duration_ms":3000}', NOW() - INTERVAL '20 days', NOW() - INTERVAL '20 days'),
('bl-018', 'usr-016', 'SWIPE_RIGHT',      'USER',    'usr-007',  '{"score":0.73}', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('bl-019', 'usr-017', 'VIEW_PROFILE',     'USER',    'usr-005',  '{"source":"search"}', NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'),
('bl-020', 'usr-020', 'VIEW_STORY',       'STORY',   'str-016',  '{"source":"top_bar"}', NOW() - INTERVAL '12 hours', NOW() - INTERVAL '12 hours');

-- 19. BẢNG: ai_data.recommendation_caches (10 records)
INSERT INTO ai_data.recommendation_caches (cache_id, user_id, type, recommendations, expires_at, created_at, updated_at) VALUES
('rc-001', 'usr-001', 'FRIEND', '{"users":["usr-006","usr-009","usr-012","usr-014","usr-015"],"scores":[0.91,0.88,0.85,0.82,0.79]}', NOW() + INTERVAL '6 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
('rc-002', 'usr-001', 'POST',   '{"posts":["post-020","post-022","post-013","post-024"],"scores":[0.93,0.89,0.85,0.81]}', NOW() + INTERVAL '1 hour',  NOW() - INTERVAL '30 mins', NOW() - INTERVAL '30 mins'),
('rc-003', 'usr-002', 'FRIEND', '{"users":["usr-010","usr-012","usr-014","usr-015"],"scores":[0.88,0.85,0.82,0.78]}', NOW() + INTERVAL '5 hours', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
('rc-004', 'usr-003', 'DATING', '{"users":["usr-014","usr-016","usr-020"],"scores":[0.87,0.83,0.78]}', NOW() + INTERVAL '4 hours', NOW() - INTERVAL '4 hours', NOW() - INTERVAL '4 hours'),
('rc-005', 'usr-005', 'FRIEND', '{"users":["usr-003","usr-011","usr-019"],"scores":[0.86,0.82,0.79]}', NOW() + INTERVAL '5 hours', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
('rc-006', 'usr-006', 'POST',   '{"posts":["post-013","post-009","post-016","post-001"],"scores":[0.94,0.90,0.86,0.82]}', NOW() + INTERVAL '2 hours', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
('rc-007', 'usr-007', 'DATING', '{"users":["usr-016","usr-018"],"scores":[0.89,0.75]}', NOW() + INTERVAL '6 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
('rc-008', 'usr-011', 'FRIEND', '{"users":["usr-007","usr-014","usr-016"],"scores":[0.83,0.80,0.77]}', NOW() + INTERVAL '4 hours', NOW() - INTERVAL '4 hours', NOW() - INTERVAL '4 hours'),
('rc-009', 'usr-016', 'DATING', '{"users":["usr-003","usr-011","usr-015"],"scores":[0.90,0.85,0.80]}', NOW() + INTERVAL '5 hours', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
('rc-010', 'usr-020', 'POST',   '{"posts":["post-004","post-008","post-022"],"scores":[0.91,0.87,0.83]}', NOW() + INTERVAL '3 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours');

-- 20. BẢNG: ai_data.trust_score_logs (10 records)
INSERT INTO ai_data.trust_score_logs (log_id, user_id, delta, reason, created_at, updated_at) VALUES
('tsl-001', 'usr-007', -10.0, 'Bao cao vi pham: gui spam tin nhan trong nhom',              NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days'),
('tsl-002', 'usr-007', -5.0,  'Binh luan xuc pham nguoi khac',                              NOW() - INTERVAL '80 days',  NOW() - INTERVAL '80 days'),
('tsl-003', 'usr-018', -20.0, 'Tai khoan bi ban hang vi vi pham chinh sach quang cao',      NOW() - INTERVAL '95 days',  NOW() - INTERVAL '95 days'),
('tsl-004', 'usr-018', -8.0,  'Dang noi dung spam lien tuc',                                NOW() - INTERVAL '85 days',  NOW() - INTERVAL '85 days'),
('tsl-005', 'usr-001', +2.0,  'Hoan thanh xac minh so dien thoai',                          NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('tsl-006', 'usr-003', +3.0,  'Tai khoan co nhieu contribution gia tri cho cong dong',      NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days'),
('tsl-007', 'usr-009', +5.0,  'Xac minh chung chi nghe nghiep (bac si)',                    NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('tsl-008', 'usr-005', +5.0,  'Xac minh doanh nghiep hop phap',                             NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('tsl-009', 'usr-015', +2.0,  'Hoan thanh xac minh danh tinh voi CCCD',                    NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('tsl-010', 'usr-007', +5.0,  'Khong co vi pham trong 30 ngay qua - phuc hoi diem',        NOW() - INTERVAL '50 days',  NOW() - INTERVAL '50 days');

-- 21. BẢNG: ai_data.appeal_requests (5 records)
INSERT INTO ai_data.appeal_requests (appeal_id, user_id, report_id, reason, status, reviewed_by, created_at, updated_at) VALUES
('apr-001', 'usr-007', 'rpt-001', 'Toi khong gui spam, do la loi hieu nham. Tin nhan do la goi y hop le trong nhom du lich.',  'APPROVED', 'adm-002', NOW() - INTERVAL '88 days',  NOW() - INTERVAL '85 days'),
('apr-002', 'usr-015', 'rpt-003', 'Toi la nhiem anh gia chinh thuc, khong phai tai khoan gia mao. Dang ky portfolio tai maiphotography.vn.', 'APPROVED', 'adm-002', NOW() - INTERVAL '68 days',  NOW() - INTERVAL '65 days'),
('apr-003', 'usr-016', 'rpt-008', 'Toi khong lua dao ai. San pham cua toi la chinh hang, co hoa don day du. Vui long xem lai.', 'PENDING', NULL, NOW() - INTERVAL '18 days',  NOW() - INTERVAL '18 days'),
('apr-004', 'usr-007', 'rpt-006', 'Toi chi gui 2 tin nhan hoi tham, khong phai quay roi. Minh hieu nham nhau.', 'REJECTED', 'adm-001', NOW() - INTERVAL '43 days',  NOW() - INTERVAL '40 days'),
('apr-005', 'usr-018', 'rpt-002', 'Thong tin san pham trong bai viet la chinh xac. Vui long xem lai nguon tham khao.', 'PENDING', NULL, NOW() - INTERVAL '78 days',  NOW() - INTERVAL '78 days');
