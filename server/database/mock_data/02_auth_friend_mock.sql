-- ============================================================
-- MOCK DATA: Schema AUTH + FRIEND
-- ============================================================

-- ─────────────────────────────────────────────
-- 1. BẢNG: auth.refresh_tokens (20 records)
-- ─────────────────────────────────────────────
INSERT INTO auth.refresh_tokens (token_id, account_id, token_hash, device_info, ip_address, expires_at, is_revoked, created_at, updated_at) VALUES
('tok-001', 'acc-001', 'hash_rt_001_active',   'Mozilla/5.0 Chrome/120 - Windows 11',    '113.161.45.12',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-002', 'acc-002', 'hash_rt_002_active',   'Mozilla/5.0 Chrome/120 - MacOS',         '14.245.32.198',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('tok-003', 'acc-003', 'hash_rt_003_active',   'Mozilla/5.0 Safari/17 - iPhone 15',      '171.225.18.74',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-004', 'acc-004', 'hash_rt_004_active',   'MSN App v2.1 - Android 14',              '27.68.230.52',   NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days'),
('tok-005', 'acc-005', 'hash_rt_005_active',   'Mozilla/5.0 Edge/120 - Windows 11',      '103.9.76.14',    NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-006', 'acc-006', 'hash_rt_006_active',   'Mozilla/5.0 Chrome/120 - Android 13',    '42.118.23.91',   NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '5 days',  NOW() - INTERVAL '5 days'),
('tok-007', 'acc-007', 'hash_rt_007_revoked',  'Mozilla/5.0 Firefox/121 - Windows 10',   '118.70.145.32',  NOW() - INTERVAL '1 day',  true,  NOW() - INTERVAL '15 days', NOW() - INTERVAL '1 day'),
('tok-008', 'acc-008', 'hash_rt_008_active',   'MSN App v2.1 - iOS 17',                  '14.169.54.88',   NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-009', 'acc-009', 'hash_rt_009_active',   'Mozilla/5.0 Chrome/120 - Windows 11',    '116.108.91.23',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '4 days',  NOW() - INTERVAL '4 days'),
('tok-010', 'acc-010', 'hash_rt_010_active',   'Mozilla/5.0 Chrome/120 - MacOS',         '203.162.78.45',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-011', 'acc-011', 'hash_rt_011_active',   'Mozilla/5.0 Chrome/120 - Linux',         '27.72.98.17',    NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('tok-012', 'acc-012', 'hash_rt_012_active',   'Mozilla/5.0 Safari/17 - MacOS',          '113.184.22.61',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-013', 'acc-013', 'hash_rt_013_expired',  'MSN App v2.0 - Android 12',              '58.186.143.27',  NOW() - INTERVAL '3 days', false, NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days'),
('tok-014', 'acc-014', 'hash_rt_014_active',   'Mozilla/5.0 Chrome/120 - Windows 11',    '14.232.109.56',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days'),
('tok-015', 'acc-015', 'hash_rt_015_active',   'Mozilla/5.0 Chrome/120 - Windows 10',    '171.252.34.89',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '7 days',  NOW() - INTERVAL '7 days'),
('tok-016', 'acc-016', 'hash_rt_016_active',   'MSN App v2.1 - iOS 17',                  '42.114.78.23',   NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('tok-017', 'acc-017', 'hash_rt_017_active',   'Mozilla/5.0 Chrome/120 - MacOS',         '103.21.45.67',   NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-018', 'acc-019', 'hash_rt_018_active',   'Mozilla/5.0 Firefox/121 - Windows 11',   '27.65.112.98',   NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
('tok-019', 'acc-020', 'hash_rt_019_active',   'Mozilla/5.0 Chrome/120 - Android 14',    '113.190.76.34',  NOW() + INTERVAL '7 days', false, NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
('tok-020', 'acc-001', 'hash_rt_020_revoked',  'Mozilla/5.0 Chrome/119 - Windows 11',    '113.161.45.12',  NOW() - INTERVAL '7 days', true,  NOW() - INTERVAL '20 days', NOW() - INTERVAL '7 days');

-- ─────────────────────────────────────────────
-- 2. BẢNG: auth.oauth_providers (10 records)
-- ─────────────────────────────────────────────
INSERT INTO auth.oauth_providers (oauth_id, account_id, provider, provider_user_id, access_token, created_at, updated_at) VALUES
('oau-001', 'acc-001', 'GOOGLE',   'google_uid_nguyenvannam',    'ya29.google_token_001_sample', NOW() - INTERVAL '180 days', NOW() - INTERVAL '1 day'),
('oau-002', 'acc-002', 'FACEBOOK', 'fb_uid_tranthihoa',          'EAA_facebook_token_002_sample', NOW() - INTERVAL '175 days', NOW() - INTERVAL '2 days'),
('oau-003', 'acc-003', 'GOOGLE',   'google_uid_lehoanganh',      'ya29.google_token_003_sample', NOW() - INTERVAL '170 days', NOW() - INTERVAL '1 day'),
('oau-004', 'acc-005', 'GOOGLE',   'google_uid_doanminhtuan',    'ya29.google_token_005_sample', NOW() - INTERVAL '160 days', NOW() - INTERVAL '1 day'),
('oau-005', 'acc-006', 'FACEBOOK', 'fb_uid_vothilanhuong',       'EAA_facebook_token_006_sample', NOW() - INTERVAL '155 days', NOW() - INTERVAL '5 days'),
('oau-006', 'acc-008', 'GOOGLE',   'google_uid_ngothikimloan',   'ya29.google_token_008_sample', NOW() - INTERVAL '145 days', NOW() - INTERVAL '1 day'),
('oau-007', 'acc-010', 'FACEBOOK', 'fb_uid_dinhthuphuong',       'EAA_facebook_token_010_sample', NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('oau-008', 'acc-011', 'GITHUB',   'github_uid_tranquocbao',     'gho_github_token_011_sample',  NOW() - INTERVAL '130 days', NOW() - INTERVAL '2 days'),
('oau-009', 'acc-016', 'GOOGLE',   'google_uid_luongthithuy',    'ya29.google_token_016_sample', NOW() - INTERVAL '105 days', NOW() - INTERVAL '2 days'),
('oau-010', 'acc-020', 'FACEBOOK', 'fb_uid_nguyenngocbich',      'EAA_facebook_token_020_sample', NOW() - INTERVAL '85 days',  NOW() - INTERVAL '2 days');

-- ============================================================
-- SCHEMA: FRIEND
-- ============================================================

-- ─────────────────────────────────────────────
-- 3. BẢNG: friend.friend_requests (20 records)
-- ─────────────────────────────────────────────
INSERT INTO friend.friend_requests (request_id, sender_id, receiver_id, status, message, created_at, updated_at) VALUES
('freq-001', 'usr-001', 'usr-002', 'ACCEPTED',   'Chao ban, minh la Nam. Ket ban nhe!',           NOW() - INTERVAL '170 days', NOW() - INTERVAL '165 days'),
('freq-002', 'usr-001', 'usr-003', 'ACCEPTED',   'Minh cung lam CNTT, ket ban di ban!',           NOW() - INTERVAL '168 days', NOW() - INTERVAL '163 days'),
('freq-003', 'usr-002', 'usr-004', 'ACCEPTED',   'Chao Pham Thi Mai, ket ban nhe!',              NOW() - INTERVAL '165 days', NOW() - INTERVAL '160 days'),
('freq-004', 'usr-003', 'usr-011', 'ACCEPTED',   'Hai nguoi cung code, ket ban di!',              NOW() - INTERVAL '160 days', NOW() - INTERVAL '155 days'),
('freq-005', 'usr-005', 'usr-001', 'ACCEPTED',   'Chao ban, minh nguong mo cac ban tre startup!', NOW() - INTERVAL '158 days', NOW() - INTERVAL '153 days'),
('freq-006', 'usr-006', 'usr-002', 'ACCEPTED',   'Thich anh dep cua ban lam, ket ban nhe!',       NOW() - INTERVAL '155 days', NOW() - INTERVAL '150 days'),
('freq-007', 'usr-007', 'usr-016', 'ACCEPTED',   'Cung thich anime, ket ban nhe!',                NOW() - INTERVAL '148 days', NOW() - INTERVAL '143 days'),
('freq-008', 'usr-008', 'usr-004', 'ACCEPTED',   'Chao dong nghiep, ket ban nhe!',               NOW() - INTERVAL '145 days', NOW() - INTERVAL '140 days'),
('freq-009', 'usr-009', 'usr-005', 'ACCEPTED',   'Chao anh, em hoc nhieu tu anh lam!',           NOW() - INTERVAL '140 days', NOW() - INTERVAL '135 days'),
('freq-010', 'usr-010', 'usr-012', 'ACCEPTED',   'Cung lam thiet ke, ket ban di!',               NOW() - INTERVAL '138 days', NOW() - INTERVAL '133 days'),
('freq-011', 'usr-011', 'usr-001', 'ACCEPTED',   'Ket ban di!',                                  NOW() - INTERVAL '135 days', NOW() - INTERVAL '130 days'),
('freq-012', 'usr-013', 'usr-006', 'ACCEPTED',   'Food blogger di an nhe, minh co the nau!',     NOW() - INTERVAL '130 days', NOW() - INTERVAL '125 days'),
('freq-013', 'usr-014', 'usr-010', 'ACCEPTED',   'Thich anh dep cua ban qua, ket ban di!',       NOW() - INTERVAL '128 days', NOW() - INTERVAL '123 days'),
('freq-014', 'usr-015', 'usr-006', 'ACCEPTED',   'Minh chup anh, ban viet bai - hop tac nhe!',   NOW() - INTERVAL '125 days', NOW() - INTERVAL '120 days'),
('freq-015', 'usr-017', 'usr-005', 'ACCEPTED',   'Chao dong nghiep startup, ket ban!',           NOW() - INTERVAL '120 days', NOW() - INTERVAL '115 days'),
('freq-016', 'usr-018', 'usr-007', 'ACCEPTED',   'Hai nguoi cung thich anime, ket ban!',         NOW() - INTERVAL '115 days', NOW() - INTERVAL '110 days'),
('freq-017', 'usr-019', 'usr-009', 'ACCEPTED',   'Chao bac si, minh luat su, ket ban nhe!',     NOW() - INTERVAL '110 days', NOW() - INTERVAL '105 days'),
('freq-018', 'usr-020', 'usr-008', 'ACCEPTED',   'Cung co quan tam den suc khoe tam than!',      NOW() - INTERVAL '105 days', NOW() - INTERVAL '100 days'),
('freq-019', 'usr-016', 'usr-002', 'PENDING',    'Chao chi, em thich style cua chi lam!',        NOW() - INTERVAL '5 days',   NOW() - INTERVAL '5 days'),
('freq-020', 'usr-014', 'usr-006', 'PENDING',    'Chao ban, minh cung lam marketing!',           NOW() - INTERVAL '3 days',   NOW() - INTERVAL '3 days');

-- ─────────────────────────────────────────────
-- 4. BẢNG: friend.friendships (20 pairs)
-- ─────────────────────────────────────────────
INSERT INTO friend.friendships (friendship_id, user_id_1, user_id_2, created_at, updated_at) VALUES
('frd-001', 'usr-001', 'usr-002', NOW() - INTERVAL '165 days', NOW() - INTERVAL '165 days'),
('frd-002', 'usr-001', 'usr-003', NOW() - INTERVAL '163 days', NOW() - INTERVAL '163 days'),
('frd-003', 'usr-002', 'usr-004', NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('frd-004', 'usr-003', 'usr-011', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('frd-005', 'usr-001', 'usr-005', NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days'),
('frd-006', 'usr-002', 'usr-006', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('frd-007', 'usr-007', 'usr-016', NOW() - INTERVAL '143 days', NOW() - INTERVAL '143 days'),
('frd-008', 'usr-004', 'usr-008', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('frd-009', 'usr-005', 'usr-009', NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('frd-010', 'usr-010', 'usr-012', NOW() - INTERVAL '133 days', NOW() - INTERVAL '133 days'),
('frd-011', 'usr-001', 'usr-011', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('frd-012', 'usr-006', 'usr-013', NOW() - INTERVAL '125 days', NOW() - INTERVAL '125 days'),
('frd-013', 'usr-010', 'usr-014', NOW() - INTERVAL '123 days', NOW() - INTERVAL '123 days'),
('frd-014', 'usr-006', 'usr-015', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('frd-015', 'usr-005', 'usr-017', NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days'),
('frd-016', 'usr-007', 'usr-018', NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days'),
('frd-017', 'usr-009', 'usr-019', NOW() - INTERVAL '105 days', NOW() - INTERVAL '105 days'),
('frd-018', 'usr-008', 'usr-020', NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('frd-019', 'usr-003', 'usr-017', NOW() - INTERVAL '95 days',  NOW() - INTERVAL '95 days'),
('frd-020', 'usr-002', 'usr-020', NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days');

-- ─────────────────────────────────────────────
-- 5. BẢNG: friend.user_blocks (5 records)
-- ─────────────────────────────────────────────
INSERT INTO friend.user_blocks (block_id, blocker_id, blocked_id, created_at, updated_at) VALUES
('blk-001', 'usr-001', 'usr-019', NOW() - INTERVAL '30 days',  NOW() - INTERVAL '30 days'),
('blk-002', 'usr-006', 'usr-018', NOW() - INTERVAL '25 days',  NOW() - INTERVAL '25 days'),
('blk-003', 'usr-009', 'usr-015', NOW() - INTERVAL '20 days',  NOW() - INTERVAL '20 days'),
('blk-004', 'usr-012', 'usr-007', NOW() - INTERVAL '15 days',  NOW() - INTERVAL '15 days'),
('blk-005', 'usr-017', 'usr-016', NOW() - INTERVAL '10 days',  NOW() - INTERVAL '10 days');
