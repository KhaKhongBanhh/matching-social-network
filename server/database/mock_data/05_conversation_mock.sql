-- ============================================================
-- MOCK DATA: Schema CONVERSATION
-- Mô tả: Conversations, messages, call logs...
-- ============================================================

-- ─────────────────────────────────────────────
-- 1. BẢNG: conversation.conversations (15 records)
-- ─────────────────────────────────────────────
INSERT INTO conversation.conversations (conversation_id, type, name, avatar_url, created_by, created_at, updated_at) VALUES
-- Direct conversations (private chat 1-1)
('conv-001', 'DIRECT', NULL, NULL, 'usr-001', NOW() - INTERVAL '159 days', NOW() - INTERVAL '1 hour'),
('conv-002', 'DIRECT', NULL, NULL, 'usr-001', NOW() - INTERVAL '154 days', NOW() - INTERVAL '2 hours'),
('conv-003', 'DIRECT', NULL, NULL, 'usr-003', NOW() - INTERVAL '150 days', NOW() - INTERVAL '3 hours'),
('conv-004', 'DIRECT', NULL, NULL, 'usr-005', NOW() - INTERVAL '148 days', NOW() - INTERVAL '4 hours'),
('conv-005', 'DIRECT', NULL, NULL, 'usr-006', NOW() - INTERVAL '140 days', NOW() - INTERVAL '5 hours'),
('conv-006', 'DIRECT', NULL, NULL, 'usr-008', NOW() - INTERVAL '135 days', NOW() - INTERVAL '1 day'),
('conv-007', 'DIRECT', NULL, NULL, 'usr-007', NOW() - INTERVAL '129 days', NOW() - INTERVAL '2 days'),
('conv-008', 'DIRECT', NULL, NULL, 'usr-009', NOW() - INTERVAL '125 days', NOW() - INTERVAL '1 day'),
('conv-009', 'DIRECT', NULL, NULL, 'usr-002', NOW() - INTERVAL '120 days', NOW() - INTERVAL '30 mins'),
('conv-010', 'DIRECT', NULL, NULL, 'usr-011', NOW() - INTERVAL '115 days', NOW() - INTERVAL '3 hours'),
-- Group conversations
('conv-011', 'GROUP', 'Dev Vietnam Community', 'https://picsum.photos/seed/grp1/200/200', 'usr-003', NOW() - INTERVAL '150 days', NOW() - INTERVAL '30 mins'),
('conv-012', 'GROUP', 'Nhom du lich mua he', 'https://picsum.photos/seed/grp2/200/200', 'usr-001', NOW() - INTERVAL '130 days', NOW() - INTERVAL '1 hour'),
('conv-013', 'GROUP', 'Foodie Sai Gon', 'https://picsum.photos/seed/grp3/200/200', 'usr-006', NOW() - INTERVAL '120 days', NOW() - INTERVAL '2 hours'),
('conv-014', 'GROUP', 'Startup Founders VN', 'https://picsum.photos/seed/grp4/200/200', 'usr-005', NOW() - INTERVAL '100 days', NOW() - INTERVAL '1 day'),
('conv-015', 'GROUP', 'Lop Y6 BYD HCM 2025', 'https://picsum.photos/seed/grp5/200/200', 'usr-004', NOW() - INTERVAL '90 days',  NOW() - INTERVAL '3 hours');

-- ─────────────────────────────────────────────
-- 2. BẢNG: conversation.conversation_members
-- ─────────────────────────────────────────────
INSERT INTO conversation.conversation_members (member_id, conversation_id, user_id, role, joined_at, created_at, updated_at) VALUES
-- Direct conv-001: usr-001 & usr-002 (match)
('mbr-001', 'conv-001', 'usr-001', 'MEMBER', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('mbr-002', 'conv-001', 'usr-002', 'MEMBER', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
-- Direct conv-002: usr-001 & usr-008
('mbr-003', 'conv-002', 'usr-001', 'MEMBER', NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('mbr-004', 'conv-002', 'usr-008', 'MEMBER', NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
-- Direct conv-003: usr-003 & usr-004
('mbr-005', 'conv-003', 'usr-003', 'MEMBER', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('mbr-006', 'conv-003', 'usr-004', 'MEMBER', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
-- Direct conv-004: usr-005 & usr-009
('mbr-007', 'conv-004', 'usr-005', 'MEMBER', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('mbr-008', 'conv-004', 'usr-009', 'MEMBER', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
-- Direct conv-005: usr-006 & usr-013
('mbr-009', 'conv-005', 'usr-006', 'MEMBER', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('mbr-010', 'conv-005', 'usr-013', 'MEMBER', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
-- Direct conv-006: usr-008 & usr-011
('mbr-011', 'conv-006', 'usr-008', 'MEMBER', NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('mbr-012', 'conv-006', 'usr-011', 'MEMBER', NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
-- Direct conv-007: usr-007 & usr-016
('mbr-013', 'conv-007', 'usr-007', 'MEMBER', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('mbr-014', 'conv-007', 'usr-016', 'MEMBER', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
-- Direct conv-008: usr-009 & usr-019
('mbr-015', 'conv-008', 'usr-009', 'MEMBER', NOW() - INTERVAL '125 days', NOW() - INTERVAL '125 days', NOW() - INTERVAL '125 days'),
('mbr-016', 'conv-008', 'usr-019', 'MEMBER', NOW() - INTERVAL '125 days', NOW() - INTERVAL '125 days', NOW() - INTERVAL '125 days'),
-- Direct conv-009: usr-002 & usr-020
('mbr-017', 'conv-009', 'usr-002', 'MEMBER', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('mbr-018', 'conv-009', 'usr-020', 'MEMBER', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
-- Direct conv-010: usr-011 & usr-001
('mbr-019', 'conv-010', 'usr-011', 'MEMBER', NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days'),
('mbr-020', 'conv-010', 'usr-001', 'MEMBER', NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days'),
-- Group conv-011: Dev Vietnam Community
('mbr-021', 'conv-011', 'usr-003', 'ADMIN',  NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('mbr-022', 'conv-011', 'usr-001', 'MEMBER', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('mbr-023', 'conv-011', 'usr-011', 'MEMBER', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('mbr-024', 'conv-011', 'usr-017', 'MEMBER', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('mbr-025', 'conv-011', 'usr-007', 'MEMBER', NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
-- Group conv-012: Nhom du lich mua he
('mbr-026', 'conv-012', 'usr-001', 'ADMIN',  NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('mbr-027', 'conv-012', 'usr-002', 'MEMBER', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('mbr-028', 'conv-012', 'usr-006', 'MEMBER', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('mbr-029', 'conv-012', 'usr-015', 'MEMBER', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
-- Group conv-013: Foodie Sai Gon
('mbr-030', 'conv-013', 'usr-006', 'ADMIN',  NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('mbr-031', 'conv-013', 'usr-001', 'MEMBER', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('mbr-032', 'conv-013', 'usr-013', 'MEMBER', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('mbr-033', 'conv-013', 'usr-008', 'MEMBER', NOW() - INTERVAL '118 days', NOW() - INTERVAL '118 days', NOW() - INTERVAL '118 days'),
-- Group conv-014: Startup Founders VN
('mbr-034', 'conv-014', 'usr-005', 'ADMIN',  NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('mbr-035', 'conv-014', 'usr-017', 'MEMBER', NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('mbr-036', 'conv-014', 'usr-003', 'MEMBER', NOW() - INTERVAL '99 days',  NOW() - INTERVAL '99 days',  NOW() - INTERVAL '99 days'),
-- Group conv-015: Lop Y6
('mbr-037', 'conv-015', 'usr-004', 'ADMIN',  NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days'),
('mbr-038', 'conv-015', 'usr-009', 'MEMBER', NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days');

-- ─────────────────────────────────────────────
-- 3. BẢNG: conversation.messages (30 records)
-- ─────────────────────────────────────────────
INSERT INTO conversation.messages (message_id, conversation_id, sender_id, content, type, is_deleted, created_at, updated_at) VALUES
-- conv-001: usr-001 & usr-002 (dating match)
('msg-001', 'conv-001', 'usr-001', 'Chao Hoa! Minh la Nam, rat vui duoc ket noi voi ban day!', 'TEXT', false, NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('msg-002', 'conv-001', 'usr-002', 'Chao Nam! Minh cung vay. Minh thay profile cua ban thu vi lam. Ban o khu nao ben HCM?', 'TEXT', false, NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('msg-003', 'conv-001', 'usr-001', 'Minh o Quan 1. Con ban o Ha Noi phai khong? Ban hay di HCM chua?', 'TEXT', false, NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('msg-004', 'conv-001', 'usr-002', 'Da! Em o Ha Noi. Em da di HCM 2 lan roi, dep lam anh oi! Cuoi nam em co ke hoach vao HCM choi day!', 'TEXT', false, NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('msg-005', 'conv-001', 'usr-001', 'Tuyet! Bao gio vao anh se dan di an pho cuon Tay Ho va ca phe truong tien nhe!', 'TEXT', false, NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '1 hour'),
-- conv-002: usr-001 & usr-008
('msg-006', 'conv-002', 'usr-001', 'Hi Kim Loan! Toi thay ban day yoga o Binh Thanh phai khong? Minh cung muon hoc.', 'TEXT', false, NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days'),
('msg-007', 'conv-002', 'usr-008', 'Chao ban! Co day, minh day yoga buoi sang. Ban co muon tham gia lop khong?', 'TEXT', false, NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days'),
('msg-008', 'conv-002', 'usr-001', 'Co! Buoi nao trong tuan the?', 'TEXT', false, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
-- conv-011: Group Dev Vietnam
('msg-009', 'conv-011', 'usr-003', 'Chao ca nha! Tuan nay ai co project moi khong? Share len nhe!', 'TEXT', false, NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('msg-010', 'conv-011', 'usr-011', 'Minh vua open source NLP toolkit viet bang Python. Mong moi nguoi contribute!', 'TEXT', false, NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('msg-011', 'conv-011', 'usr-001', 'Cool qua! Star repo roi. Co API docs chua?', 'TEXT', false, NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('msg-012', 'conv-011', 'usr-003', 'Hay lam! Hackathon thang sau co ai tham gia khong? Can team 4 nguoi.', 'TEXT', false, NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('msg-013', 'conv-011', 'usr-007', 'Minh muon join! Minh lam frontend, ai lam backend?', 'TEXT', false, NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('msg-014', 'conv-011', 'usr-011', 'Minh backend! 3 nguoi roi, can them 1 designer nua.', 'TEXT', false, NOW() - INTERVAL '30 mins', NOW() - INTERVAL '30 mins'),
-- conv-012: Group du lich
('msg-015', 'conv-012', 'usr-001', 'Mua he nay minh len ke hoach di Phu Quoc 4 ngay 3 dem nhe! Tu 1-4/7.', 'TEXT', false, NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('msg-016', 'conv-012', 'usr-002', 'OK! Minh di duoc. Dat phong kieu nao? Villa hay resort?', 'TEXT', false, NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('msg-017', 'conv-012', 'usr-006', 'Minh join! Phu Quoc nhieu diem an ngon lam, minh se list truoc.', 'TEXT', false, NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
('msg-018', 'conv-012', 'usr-015', 'OK minh di! Mang theo may anh di phong canh bien dep lam.', 'TEXT', false, NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
('msg-019', 'conv-012', 'usr-001', 'Tuyet! 4 nguoi la du. Anh se dat ve may bay va phong truoc nhe!', 'TEXT', false, NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
-- conv-013: Foodie Group
('msg-020', 'conv-013', 'usr-006', 'Cuoi tuan nay ai muon di kham pha quan bun bo Hue moi mo o Quan 3 khong?', 'TEXT', false, NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('msg-021', 'conv-013', 'usr-013', 'Minh di! Nghe noi quan do nuoc dung tuyet lam. May gio?', 'TEXT', false, NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('msg-022', 'conv-013', 'usr-001', 'Minh cung! Bun bo Hue la mon yeu thich cua minh day!', 'TEXT', false, NOW() - INTERVAL '118 days', NOW() - INTERVAL '118 days'),
('msg-023', 'conv-013', 'usr-008', 'Cho minh voi! 11h30 nhe? Sau khi day xong minh ra luon.', 'TEXT', false, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
-- conv-009: usr-002 & usr-020
('msg-024', 'conv-009', 'usr-002', 'Ban Bich oi, minh dang co van de ve cach xu ly khi ban be hinh lam minh.', 'TEXT', false, NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('msg-025', 'conv-009', 'usr-020', 'Minh nghe day. Ke cu the cho minh nghe xem!', 'TEXT', false, NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('msg-026', 'conv-009', 'usr-002', 'Cam on ban nhieu lam. Ban tu van rat hay! Minh se thu cach do.', 'TEXT', false, NOW() - INTERVAL '30 mins', NOW() - INTERVAL '30 mins'),
-- conv-014: Startup Founders
('msg-027', 'conv-014', 'usr-005', 'Chao ca nha! Thang nay sales team cua minh dat 150% target. Vui qua!', 'TEXT', false, NOW() - INTERVAL '99 days', NOW() - INTERVAL '99 days'),
('msg-028', 'conv-014', 'usr-017', 'Excellent! Chuc mung! Bi quyet la gi the Tuan?', 'TEXT', false, NOW() - INTERVAL '99 days', NOW() - INTERVAL '99 days'),
('msg-029', 'conv-014', 'usr-003', 'Congrats! Team cua anh manh that. Chia se experience voi em voi!', 'TEXT', false, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day'),
('msg-030', 'conv-014', 'usr-005', 'Key la customer success phai di truoc sales. Khi KH happy ho tu refer!', 'TEXT', false, NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day');

-- ─────────────────────────────────────────────
-- 4. BẢNG: conversation.message_read_receipts (20 records)
-- ─────────────────────────────────────────────
INSERT INTO conversation.message_read_receipts (receipt_id, message_id, user_id, read_at, created_at, updated_at) VALUES
('rcp-001', 'msg-001', 'usr-002', NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('rcp-002', 'msg-002', 'usr-001', NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('rcp-003', 'msg-003', 'usr-002', NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('rcp-004', 'msg-004', 'usr-001', NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('rcp-005', 'msg-006', 'usr-008', NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days'),
('rcp-006', 'msg-007', 'usr-001', NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days'),
('rcp-007', 'msg-009', 'usr-001', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('rcp-008', 'msg-009', 'usr-011', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('rcp-009', 'msg-009', 'usr-017', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('rcp-010', 'msg-010', 'usr-003', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('rcp-011', 'msg-010', 'usr-001', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('rcp-012', 'msg-015', 'usr-002', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('rcp-013', 'msg-015', 'usr-006', NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
('rcp-014', 'msg-015', 'usr-015', NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
('rcp-015', 'msg-020', 'usr-013', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('rcp-016', 'msg-020', 'usr-001', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('rcp-017', 'msg-024', 'usr-020', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('rcp-018', 'msg-025', 'usr-002', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days', NOW() - INTERVAL '119 days'),
('rcp-019', 'msg-027', 'usr-017', NOW() - INTERVAL '99 days',  NOW() - INTERVAL '99 days',  NOW() - INTERVAL '99 days'),
('rcp-020', 'msg-027', 'usr-003', NOW() - INTERVAL '99 days',  NOW() - INTERVAL '99 days',  NOW() - INTERVAL '99 days');

-- ─────────────────────────────────────────────
-- 5. BẢNG: conversation.call_logs (10 records)
-- ─────────────────────────────────────────────
INSERT INTO conversation.call_logs (call_id, conversation_id, caller_id, type, status, duration_seconds, started_at, ended_at, created_at, updated_at) VALUES
('cal-001', 'conv-001', 'usr-001', 'AUDIO', 'ANSWERED', 300,  NOW() - INTERVAL '155 days',                 NOW() - INTERVAL '155 days' + INTERVAL '5 mins', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('cal-002', 'conv-002', 'usr-001', 'VIDEO', 'ANSWERED', 1200, NOW() - INTERVAL '150 days',                 NOW() - INTERVAL '150 days' + INTERVAL '20 mins', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('cal-003', 'conv-003', 'usr-003', 'AUDIO', 'MISSED',   0,    NOW() - INTERVAL '145 days',                 NULL, NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('cal-004', 'conv-004', 'usr-005', 'VIDEO', 'ANSWERED', 3600, NOW() - INTERVAL '140 days',                 NOW() - INTERVAL '140 days' + INTERVAL '60 mins', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('cal-005', 'conv-005', 'usr-006', 'AUDIO', 'DECLINED', 0,    NOW() - INTERVAL '135 days',                 NULL, NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('cal-006', 'conv-006', 'usr-008', 'AUDIO', 'ANSWERED', 480,  NOW() - INTERVAL '130 days',                 NOW() - INTERVAL '130 days' + INTERVAL '8 mins', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('cal-007', 'conv-011', 'usr-003', 'VIDEO', 'ANSWERED', 5400, NOW() - INTERVAL '120 days',                 NOW() - INTERVAL '120 days' + INTERVAL '90 mins', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('cal-008', 'conv-012', 'usr-001', 'VIDEO', 'ANSWERED', 2700, NOW() - INTERVAL '110 days',                 NOW() - INTERVAL '110 days' + INTERVAL '45 mins', NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days'),
('cal-009', 'conv-014', 'usr-005', 'VIDEO', 'ANSWERED', 7200, NOW() - INTERVAL '90 days',                  NOW() - INTERVAL '90 days' + INTERVAL '120 mins', NOW() - INTERVAL '90 days', NOW() - INTERVAL '90 days'),
('cal-010', 'conv-001', 'usr-002', 'VIDEO', 'ANSWERED', 900,  NOW() - INTERVAL '5 hours',                  NOW() - INTERVAL '5 hours' + INTERVAL '15 mins', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '5 hours');

-- ─────────────────────────────────────────────
-- 6. BẢNG: conversation.call_participants (15 records)
-- ─────────────────────────────────────────────
INSERT INTO conversation.call_participants (participant_id, call_id, user_id, joined_at, left_at, created_at, updated_at) VALUES
('cpt-001', 'cal-001', 'usr-001', NOW() - INTERVAL '155 days',                  NOW() - INTERVAL '155 days' + INTERVAL '5 mins', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('cpt-002', 'cal-001', 'usr-002', NOW() - INTERVAL '155 days' + INTERVAL '10s', NOW() - INTERVAL '155 days' + INTERVAL '5 mins', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('cpt-003', 'cal-002', 'usr-001', NOW() - INTERVAL '150 days',                  NOW() - INTERVAL '150 days' + INTERVAL '20 mins', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('cpt-004', 'cal-002', 'usr-008', NOW() - INTERVAL '150 days' + INTERVAL '15s', NOW() - INTERVAL '150 days' + INTERVAL '20 mins', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('cpt-005', 'cal-004', 'usr-005', NOW() - INTERVAL '140 days',                  NOW() - INTERVAL '140 days' + INTERVAL '60 mins', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('cpt-006', 'cal-004', 'usr-009', NOW() - INTERVAL '140 days' + INTERVAL '30s', NOW() - INTERVAL '140 days' + INTERVAL '60 mins', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('cpt-007', 'cal-006', 'usr-008', NOW() - INTERVAL '130 days',                  NOW() - INTERVAL '130 days' + INTERVAL '8 mins', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('cpt-008', 'cal-006', 'usr-011', NOW() - INTERVAL '130 days' + INTERVAL '5s',  NOW() - INTERVAL '130 days' + INTERVAL '8 mins', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('cpt-009', 'cal-007', 'usr-003', NOW() - INTERVAL '120 days',                  NOW() - INTERVAL '120 days' + INTERVAL '90 mins', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('cpt-010', 'cal-007', 'usr-001', NOW() - INTERVAL '120 days' + INTERVAL '30s', NOW() - INTERVAL '120 days' + INTERVAL '90 mins', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('cpt-011', 'cal-007', 'usr-011', NOW() - INTERVAL '120 days' + INTERVAL '1 min', NOW() - INTERVAL '120 days' + INTERVAL '90 mins', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('cpt-012', 'cal-008', 'usr-001', NOW() - INTERVAL '110 days',                  NOW() - INTERVAL '110 days' + INTERVAL '45 mins', NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days'),
('cpt-013', 'cal-008', 'usr-002', NOW() - INTERVAL '110 days' + INTERVAL '10s', NOW() - INTERVAL '110 days' + INTERVAL '45 mins', NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days'),
('cpt-014', 'cal-010', 'usr-002', NOW() - INTERVAL '5 hours',                   NOW() - INTERVAL '5 hours' + INTERVAL '15 mins', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '5 hours'),
('cpt-015', 'cal-010', 'usr-001', NOW() - INTERVAL '5 hours' + INTERVAL '10s',  NOW() - INTERVAL '5 hours' + INTERVAL '15 mins', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '5 hours');

-- ─────────────────────────────────────────────
-- 7. BẢNG: conversation.message_attachments (5 records)
-- ─────────────────────────────────────────────
INSERT INTO conversation.message_attachments (attachment_id, message_id, url, file_name, file_size, mime_type, created_at, updated_at) VALUES
('att-001', 'msg-010', 'https://github.com/tranquocbao/vn-nlp/archive/main.zip', 'vn-nlp-toolkit.zip', 2048576, 'application/zip', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('att-002', 'msg-015', 'https://example.com/phuquoc-itinerary.pdf', 'Ke-hoach-Phu-Quoc.pdf', 512000, 'application/pdf', NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('att-003', 'msg-019', 'https://picsum.photos/seed/ticket1/800/400', 'Ve-may-bay.jpg', 204800, 'image/jpeg', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
('att-004', 'msg-027', 'https://example.com/sales-report-oct2026.xlsx', 'Sales-Report-Oct2026.xlsx', 102400, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', NOW() - INTERVAL '99 days', NOW() - INTERVAL '99 days'),
('att-005', 'msg-030', 'https://example.com/customer-success-framework.pdf', 'Customer-Success-Framework.pdf', 716800, 'application/pdf', NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day');
