-- ============================================================
-- MOCK DATA: Schema CONTENT
-- Mô tả: Posts, comments, reactions, hashtags, stories...
-- ============================================================

-- ─────────────────────────────────────────────
-- 1. BẢNG: content.posts (25 posts)
-- ─────────────────────────────────────────────
INSERT INTO content.posts (post_id, user_id, content, visibility, is_deleted, created_at, updated_at) VALUES
('post-001', 'usr-001', 'Hom nay check-in quan ca phe moi mo o quan 1. View dep, nuoc ngon, gia hop ly. Recommend ae toi thu nhe! #CaPheHCM #CheckIn', 'PUBLIC', false, NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('post-002', 'usr-002', 'Thi xong roi! Ket qua mon hoa my thuat duoc 9.5 diem, vui qua! Cam on thay co da giang day. #HoaMy #SinhVien', 'PUBLIC', false, NOW() - INTERVAL '168 days', NOW() - INTERVAL '168 days'),
('post-003', 'usr-003', 'Vua deploy thanh cong he thong micro-service moi. Code sach, test day du, CI/CD chay ngon. Feeling productive hom nay! #Developer #NodeJS', 'PUBLIC', false, NOW() - INTERVAL '165 days', NOW() - INTERVAL '165 days'),
('post-004', 'usr-004', 'Hom nay ca khoa di kham benh vien thuc hanh. Lan dau tieu chuan chu ky mau tu tinh mach. Hoi run nhung lam duoc! #YKhoa #SinhVien', 'FRIENDS', false, NOW() - INTERVAL '163 days', NOW() - INTERVAL '163 days'),
('post-005', 'usr-005', 'Vua pitch startup xong truoc 200 nha dau tu. Nervous lam nhung ket qua rat tot - 3 quy dau tu tien hanh noi chuyen! Cam on tat ca moi nguoi da ung ho! #Startup #EdTech #Vietnam', 'PUBLIC', false, NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('post-006', 'usr-006', 'Review pho bo Hang Duong - Ha Noi: Nuoc dung trong, xuong nau lau, banh pho tu lam. Mot bat pho sang xung dang 10 diem! Ai o Ha Noi nen an thu nhe. #AmThuc #PhoBoHaNoi #FoodBlog', 'PUBLIC', false, NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('post-007', 'usr-007', 'Vua duoc rank Diamond trong LMHT sau 200 tran. Hanh trinh dai ma vui! Next target: Master. Ai play Liên Minh không? Add minh nhe! #LMHT #Gaming #Diamond', 'PUBLIC', false, NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('post-008', 'usr-008', 'Lop Tieng Anh IELTS hom nay ra bai Writing Task 2 ve social media. Cac em hoc sinh viet rat phan thich va sang tao. Tu hao ve cac em! #DayHoc #IELTs #TiengAnh', 'PUBLIC', false, NOW() - INTERVAL '153 days', NOW() - INTERVAL '153 days'),
('post-009', 'usr-009', 'Ca phau thuat tim kho khan hom nay dien ra thanh cong. 6 tieng trong phong mo nhung ket qua rat tot. Benh nhan hoi phuc nhanh. Y hoc Viet Nam ngay cang phat trien! #BacSi #YHoc', 'PUBLIC', false, NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('post-010', 'usr-010', 'Hoan thanh ban ve thiet ke cho project cuoi ky! Concept: Nha ven song theo phong cach Dong Duong hien dai. Rat vui vi giao vien nhan xet rat cao. #KienTruc #ThietKe', 'PUBLIC', false, NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('post-011', 'usr-011', 'Toi moi open-source project side project cua toi: Vietnamese NLP toolkit viet bang Python. Star giup minh voi nhe! github.com/tranquocbao/vn-nlp #OpenSource #Python #NLP', 'PUBLIC', false, NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('post-012', 'usr-012', 'Vua hoan thanh bao bi thiet ke cho thuong hieu tra sach Viet Nam thu cong. Mau sac tu nhien, hinh anh gap la tre xanh. Rat happy voi ket qua! #ThietKe #BaoBi #Freelancer', 'PUBLIC', false, NOW() - INTERVAL '143 days', NOW() - INTERVAL '143 days'),
('post-013', 'usr-013', 'Cong thuc banh mi thit nuong ca phe mang huong vi Viet Nam: Thit nuong voi nuoc mam, ca phe den, banh mi gion. Ngon khong ke! Up anh len nhe. #NauAn #BanhMi #AmThucViet', 'PUBLIC', false, NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('post-014', 'usr-014', 'Chien dich marketing du lich mien Trung hoan thanh! 3 thang lam viec, 50 thanh pho, hang tram anh dep. Viet Nam minh dep qua! #Marketing #DuLich #VisitVietnam', 'PUBLIC', false, NOW() - INTERVAL '138 days', NOW() - INTERVAL '138 days'),
('post-015', 'usr-015', 'Golden hour o Mui Ne - Binh Thuan. Anh nay chup luc 5h30 sang, danh thuc luc 4h de di de co anh dep nhu the nay. Xung dang! #Photography #MuiNe #Sunset', 'PUBLIC', false, NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('post-016', 'usr-001', 'Weekend nay chinh phuc dinh Fansipan thanh cong! Cao 3143m so voi mat bien. Canh dep het suc, khi troi gian day but khong khoi vui! #Leo Nui #Fansipan #SaPa', 'PUBLIC', false, NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('post-017', 'usr-006', 'Banh xeo Mien Nam vs Banh xeo Mien Trung: Hai loai deu ngon theo cach rieng! Banh xeo MN: to hon, vo gion; Banh xeo MT: nho hon, nhan phong phu. Ban thich loai nao? #AmThuc #BanhXeo', 'PUBLIC', false, NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
('post-018', 'usr-003', 'Recap 2025: - Launch 3 san pham - Join 2 hackathon (1 giai nhat) - Doc 24 cuon sach - Visit 5 nuoc Chau A. 2026 hay con nhieu hon nua! #Recap #Developer #Growth', 'PUBLIC', false, NOW() - INTERVAL '125 days', NOW() - INTERVAL '125 days'),
('post-019', 'usr-016', 'Fashion week Ha Noi 2026: Xu huong thu dong nam nay la tong mau earth tone - nau dat, kem, be, reu. Rat hop voi phong cach minimalist. Style advice mien phi day! #Fashion #HaNoi', 'PUBLIC', false, NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('post-020', 'usr-020', 'Loi khuyen tam ly: Dung ngai noi "Toi can giup do". Chia se cam xuc la dung cam, khong phai yeu duoi. Hay cham soc suc khoe tinh than cua ban! #TamLy #SucKhoeTinhThan', 'PUBLIC', false, NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days'),
('post-021', 'usr-005', 'EduViet vua giu duoc 2 ty dong Series A! Cam on nha dau tu da tin tuong. Chung toi se tiep tuc phat trien giao duc Viet Nam! #Startup #EdTech #FundRaising', 'PUBLIC', false, NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days'),
('post-022', 'usr-009', 'Ngay the gioi tim mach: Hay bao ve trai tim cua ban! - Tap the duc 30p/ngay - An nhieu rau qua - Han che muoi va duong - Kham dinh ky moi nam. Suc khoe la vo gia! #TimMach #SucKhoe', 'PUBLIC', false, NOW() - INTERVAL '105 days', NOW() - INTERVAL '105 days'),
('post-023', 'usr-013', 'Nha hang Phuong Nam vua duoc diem 4.8/5 tren Google. Hon 500 danh gia tu khach. Rat vui va cam on tat ca khach hang da tin tuong! #NhaHang #AmThucViet #CamOn', 'PUBLIC', false, NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('post-024', 'usr-017', 'Chia se kinh nghiem xay dung doi ngu tech cho startup: 1. Recruit slow, fire fast 2. Culture truoc, skill co the hoc 3. Remote-first mindset 4. Feedback loop lien tuc. AMA! #Startup #Tech', 'PUBLIC', false, NOW() - INTERVAL '95 days',  NOW() - INTERVAL '95 days'),
('post-025', 'usr-011', 'Open source cua minh vua dat 1000 GitHub stars sau 3 thang. Cam on community da ung ho! Dang prepare version 2.0 voi nhieu tinh nang moi. #OpenSource #GitHub #Python', 'PUBLIC', false, NOW() - INTERVAL '90 days',  NOW() - INTERVAL '90 days');

-- ─────────────────────────────────────────────
-- 2. BẢNG: content.post_media (20 records)
-- ─────────────────────────────────────────────
INSERT INTO content.post_media (media_id, post_id, url, type, order_index, created_at, updated_at) VALUES
('med-001', 'post-001', 'https://picsum.photos/seed/cafe1/800/600',   'IMAGE', 1, NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('med-002', 'post-001', 'https://picsum.photos/seed/cafe2/800/600',   'IMAGE', 2, NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('med-003', 'post-005', 'https://picsum.photos/seed/pitch1/800/600',  'IMAGE', 1, NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('med-004', 'post-006', 'https://picsum.photos/seed/pho1/800/600',    'IMAGE', 1, NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('med-005', 'post-006', 'https://picsum.photos/seed/pho2/800/600',    'IMAGE', 2, NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('med-006', 'post-010', 'https://picsum.photos/seed/arch1/800/600',   'IMAGE', 1, NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('med-007', 'post-012', 'https://picsum.photos/seed/design1/800/600', 'IMAGE', 1, NOW() - INTERVAL '143 days', NOW() - INTERVAL '143 days'),
('med-008', 'post-013', 'https://picsum.photos/seed/food1/800/600',   'IMAGE', 1, NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('med-009', 'post-013', 'https://picsum.photos/seed/food2/800/600',   'IMAGE', 2, NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('med-010', 'post-014', 'https://picsum.photos/seed/travel1/800/600', 'IMAGE', 1, NOW() - INTERVAL '138 days', NOW() - INTERVAL '138 days'),
('med-011', 'post-014', 'https://picsum.photos/seed/travel2/800/600', 'IMAGE', 2, NOW() - INTERVAL '138 days', NOW() - INTERVAL '138 days'),
('med-012', 'post-015', 'https://picsum.photos/seed/sunset1/800/600', 'IMAGE', 1, NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('med-013', 'post-016', 'https://picsum.photos/seed/mountain1/800/600', 'IMAGE', 1, NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('med-014', 'post-016', 'https://picsum.photos/seed/mountain2/800/600', 'IMAGE', 2, NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('med-015', 'post-019', 'https://picsum.photos/seed/fashion1/800/600', 'IMAGE', 1, NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('med-016', 'post-019', 'https://picsum.photos/seed/fashion2/800/600', 'IMAGE', 2, NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('med-017', 'post-023', 'https://picsum.photos/seed/restaurant1/800/600', 'IMAGE', 1, NOW() - INTERVAL '100 days', NOW() - INTERVAL '100 days'),
('med-018', 'post-017', 'https://picsum.photos/seed/banhxeo1/800/600', 'IMAGE', 1, NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
('med-019', 'post-017', 'https://picsum.photos/seed/banhxeo2/800/600', 'IMAGE', 2, NOW() - INTERVAL '128 days', NOW() - INTERVAL '128 days'),
('med-020', 'post-021', 'https://picsum.photos/seed/startup1/800/600', 'IMAGE', 1, NOW() - INTERVAL '110 days', NOW() - INTERVAL '110 days');

-- ─────────────────────────────────────────────
-- 3. BẢNG: content.post_reactions (25 records)
-- ─────────────────────────────────────────────
INSERT INTO content.post_reactions (reaction_id, post_id, user_id, type, created_at, updated_at) VALUES
('rct-001', 'post-001', 'usr-002', 'LIKE',  NOW() - INTERVAL '169 days', NOW() - INTERVAL '169 days'),
('rct-002', 'post-001', 'usr-003', 'LOVE',  NOW() - INTERVAL '169 days', NOW() - INTERVAL '169 days'),
('rct-003', 'post-001', 'usr-005', 'LIKE',  NOW() - INTERVAL '168 days', NOW() - INTERVAL '168 days'),
('rct-004', 'post-005', 'usr-001', 'LOVE',  NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('rct-005', 'post-005', 'usr-009', 'WOW',   NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('rct-006', 'post-005', 'usr-017', 'LOVE',  NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('rct-007', 'post-006', 'usr-001', 'HAHA',  NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('rct-008', 'post-006', 'usr-013', 'LOVE',  NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('rct-009', 'post-007', 'usr-016', 'LIKE',  NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('rct-010', 'post-007', 'usr-018', 'WOW',   NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('rct-011', 'post-009', 'usr-001', 'LOVE',  NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('rct-012', 'post-009', 'usr-020', 'LOVE',  NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('rct-013', 'post-011', 'usr-001', 'LIKE',  NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('rct-014', 'post-011', 'usr-003', 'LOVE',  NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('rct-015', 'post-015', 'usr-001', 'WOW',   NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('rct-016', 'post-015', 'usr-006', 'LOVE',  NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('rct-017', 'post-015', 'usr-014', 'WOW',   NOW() - INTERVAL '133 days', NOW() - INTERVAL '133 days'),
('rct-018', 'post-016', 'usr-002', 'LOVE',  NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('rct-019', 'post-020', 'usr-008', 'LOVE',  NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('rct-020', 'post-020', 'usr-004', 'LOVE',  NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('rct-021', 'post-021', 'usr-003', 'WOW',   NOW() - INTERVAL '109 days', NOW() - INTERVAL '109 days'),
('rct-022', 'post-022', 'usr-001', 'LOVE',  NOW() - INTERVAL '104 days', NOW() - INTERVAL '104 days'),
('rct-023', 'post-024', 'usr-003', 'LIKE',  NOW() - INTERVAL '94 days',  NOW() - INTERVAL '94 days'),
('rct-024', 'post-025', 'usr-003', 'LOVE',  NOW() - INTERVAL '89 days',  NOW() - INTERVAL '89 days'),
('rct-025', 'post-025', 'usr-001', 'LIKE',  NOW() - INTERVAL '89 days',  NOW() - INTERVAL '89 days');

-- ─────────────────────────────────────────────
-- 4. BẢNG: content.comments (20 records)
-- ─────────────────────────────────────────────
INSERT INTO content.comments (comment_id, post_id, user_id, parent_comment_id, content, is_deleted, created_at, updated_at) VALUES
('cmt-001', 'post-001', 'usr-002', NULL, 'Ten quan la gi vay ban? Minh cung muon thu!', false, NOW() - INTERVAL '169 days', NOW() - INTERVAL '169 days'),
('cmt-002', 'post-001', 'usr-001', 'cmt-001', 'Quan Loi Sai Go ban oi, ngo 25 Le Loi. Mo cua 7h-22h nhe!', false, NOW() - INTERVAL '169 days', NOW() - INTERVAL '169 days'),
('cmt-003', 'post-005', 'usr-009', NULL, 'Xin chuc mung! Startup cua anh dang di dung huong roi. EduTech la tuong lai!', false, NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('cmt-004', 'post-005', 'usr-001', NULL, 'Anh cam hung qua! Minh cung dang uom mam y tuong startup day.', false, NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('cmt-005', 'post-006', 'usr-001', NULL, 'Bao gio minh len HN, phai an thu lieu. Cai cach ban ta mon an sao ma hap dan the!', false, NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('cmt-006', 'post-006', 'usr-013', NULL, 'Pho HN ngon that! Nhung pho HCM cung co net rieng, ban da thu chua?', false, NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('cmt-007', 'post-007', 'usr-016', NULL, 'Congratulation! Mình cũng đang chơi LMHT, add nhau đi!', false, NOW() - INTERVAL '154 days', NOW() - INTERVAL '154 days'),
('cmt-008', 'post-009', 'usr-020', NULL, 'Cam on bac si da chua tri benh nhan. Y duc cua bac si rat lon!', false, NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('cmt-009', 'post-010', 'usr-012', NULL, 'Ban ve dep qua! Phong cach Dong Duong hien dai rat doc dao. Ra nghe sieu day!', false, NOW() - INTERVAL '147 days', NOW() - INTERVAL '147 days'),
('cmt-010', 'post-011', 'usr-003', NULL, 'Da star va fork repo roi! Project rat hay, se tham khao nhieu.', false, NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('cmt-011', 'post-013', 'usr-006', NULL, 'Nghe mo mieng qua! Bao gio ban chia se video tutorial khong?', false, NOW() - INTERVAL '139 days', NOW() - INTERVAL '139 days'),
('cmt-012', 'post-013', 'usr-013', 'cmt-011', 'Minh se up video cuoi tuan nay ban nhe! Sub kenh de khong bo lo.', false, NOW() - INTERVAL '139 days', NOW() - INTERVAL '139 days'),
('cmt-013', 'post-015', 'usr-006', NULL, 'Anh dep xuat sac! Chup luc may gio the? Canon hay Sony the?', false, NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('cmt-014', 'post-015', 'usr-015', 'cmt-013', 'Chup 5h30 sang, dung Sony A7IV voi lens 70-200mm. Phai day som moi co anh dep the nay!', false, NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('cmt-015', 'post-016', 'usr-011', NULL, 'Chill qua! Hom nao rung di leo nui cung ban. Minh cung thich outdoor activities!', false, NOW() - INTERVAL '129 days', NOW() - INTERVAL '129 days'),
('cmt-016', 'post-020', 'usr-008', NULL, 'Cam on ban da chia se! Benh nhan cua minh cung can nghe loi nay nhieu lam.', false, NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('cmt-017', 'post-021', 'usr-009', NULL, 'Tin vui qua! Chuc mung doi ngu EduViet. Giao duc Viet Nam se thay doi!', false, NOW() - INTERVAL '109 days', NOW() - INTERVAL '109 days'),
('cmt-018', 'post-024', 'usr-001', NULL, 'Cam on anh da chia se! Diem "Recruit slow, fire fast" rat dung. Mình học được nhiều!', false, NOW() - INTERVAL '94 days', NOW() - INTERVAL '94 days'),
('cmt-019', 'post-025', 'usr-001', NULL, '1000 stars! Tuyet voi qua! Keep up the great work!', false, NOW() - INTERVAL '89 days', NOW() - INTERVAL '89 days'),
('cmt-020', 'post-022', 'usr-004', NULL, 'Cam on bac si da tu van! Minh se chia se voi gia dinh ngay.', false, NOW() - INTERVAL '104 days', NOW() - INTERVAL '104 days');

-- ─────────────────────────────────────────────
-- 5. BẢNG: content.comment_likes (15 records)
-- ─────────────────────────────────────────────
INSERT INTO content.comment_likes (like_id, comment_id, user_id, created_at, updated_at) VALUES
('clk-001', 'cmt-002', 'usr-002', NOW() - INTERVAL '169 days', NOW() - INTERVAL '169 days'),
('clk-002', 'cmt-003', 'usr-005', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('clk-003', 'cmt-004', 'usr-005', NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('clk-004', 'cmt-008', 'usr-009', NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('clk-005', 'cmt-009', 'usr-010', NOW() - INTERVAL '147 days', NOW() - INTERVAL '147 days'),
('clk-006', 'cmt-010', 'usr-011', NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('clk-007', 'cmt-012', 'usr-006', NOW() - INTERVAL '139 days', NOW() - INTERVAL '139 days'),
('clk-008', 'cmt-014', 'usr-006', NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('clk-009', 'cmt-014', 'usr-014', NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('clk-010', 'cmt-016', 'usr-020', NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('clk-011', 'cmt-017', 'usr-005', NOW() - INTERVAL '109 days', NOW() - INTERVAL '109 days'),
('clk-012', 'cmt-018', 'usr-017', NOW() - INTERVAL '94 days',  NOW() - INTERVAL '94 days'),
('clk-013', 'cmt-019', 'usr-011', NOW() - INTERVAL '89 days',  NOW() - INTERVAL '89 days'),
('clk-014', 'cmt-001', 'usr-003', NOW() - INTERVAL '169 days', NOW() - INTERVAL '169 days'),
('clk-015', 'cmt-020', 'usr-009', NOW() - INTERVAL '104 days', NOW() - INTERVAL '104 days');

-- ─────────────────────────────────────────────
-- 6. BẢNG: content.hashtags (20 records)
-- ─────────────────────────────────────────────
INSERT INTO content.hashtags (hashtag_id, name, post_count, created_at, updated_at) VALUES
('htg-001', 'AmThuc',          8,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '100 days'),
('htg-002', 'DuLich',          6,  NOW() - INTERVAL '168 days', NOW() - INTERVAL '90 days'),
('htg-003', 'CongNghe',        7,  NOW() - INTERVAL '165 days', NOW() - INTERVAL '95 days'),
('htg-004', 'SucKhoe',         5,  NOW() - INTERVAL '163 days', NOW() - INTERVAL '105 days'),
('htg-005', 'Startup',         4,  NOW() - INTERVAL '160 days', NOW() - INTERVAL '110 days'),
('htg-006', 'FoodBlog',        5,  NOW() - INTERVAL '158 days', NOW() - INTERVAL '128 days'),
('htg-007', 'Gaming',          3,  NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('htg-008', 'Photography',     6,  NOW() - INTERVAL '153 days', NOW() - INTERVAL '135 days'),
('htg-009', 'YHoc',            4,  NOW() - INTERVAL '150 days', NOW() - INTERVAL '105 days'),
('htg-010', 'ThietKe',         5,  NOW() - INTERVAL '148 days', NOW() - INTERVAL '143 days'),
('htg-011', 'OpenSource',      3,  NOW() - INTERVAL '145 days', NOW() - INTERVAL '90 days'),
('htg-012', 'NauAn',           4,  NOW() - INTERVAL '143 days', NOW() - INTERVAL '140 days'),
('htg-013', 'Marketing',       3,  NOW() - INTERVAL '138 days', NOW() - INTERVAL '120 days'),
('htg-014', 'LeoNui',          2,  NOW() - INTERVAL '135 days', NOW() - INTERVAL '130 days'),
('htg-015', 'Fashion',         3,  NOW() - INTERVAL '130 days', NOW() - INTERVAL '120 days'),
('htg-016', 'TamLy',           3,  NOW() - INTERVAL '120 days', NOW() - INTERVAL '115 days'),
('htg-017', 'Developer',       5,  NOW() - INTERVAL '165 days', NOW() - INTERVAL '125 days'),
('htg-018', 'Vietnam',         8,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '100 days'),
('htg-019', 'CaPhe',           4,  NOW() - INTERVAL '170 days', NOW() - INTERVAL '160 days'),
('htg-020', 'EdTech',          2,  NOW() - INTERVAL '160 days', NOW() - INTERVAL '110 days');

-- ─────────────────────────────────────────────
-- 7. BẢNG: content.post_hashtags (junction - 25 records)
-- ─────────────────────────────────────────────
INSERT INTO content.post_hashtags (post_id, hashtag_id, created_at, updated_at) VALUES
('post-001', 'htg-019', NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('post-001', 'htg-018', NOW() - INTERVAL '170 days', NOW() - INTERVAL '170 days'),
('post-003', 'htg-017', NOW() - INTERVAL '165 days', NOW() - INTERVAL '165 days'),
('post-003', 'htg-003', NOW() - INTERVAL '165 days', NOW() - INTERVAL '165 days'),
('post-005', 'htg-005', NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('post-005', 'htg-020', NOW() - INTERVAL '160 days', NOW() - INTERVAL '160 days'),
('post-006', 'htg-001', NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('post-006', 'htg-006', NOW() - INTERVAL '158 days', NOW() - INTERVAL '158 days'),
('post-007', 'htg-007', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('post-009', 'htg-009', NOW() - INTERVAL '150 days', NOW() - INTERVAL '150 days'),
('post-010', 'htg-010', NOW() - INTERVAL '148 days', NOW() - INTERVAL '148 days'),
('post-011', 'htg-011', NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('post-011', 'htg-003', NOW() - INTERVAL '145 days', NOW() - INTERVAL '145 days'),
('post-012', 'htg-010', NOW() - INTERVAL '143 days', NOW() - INTERVAL '143 days'),
('post-013', 'htg-001', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('post-013', 'htg-012', NOW() - INTERVAL '140 days', NOW() - INTERVAL '140 days'),
('post-014', 'htg-013', NOW() - INTERVAL '138 days', NOW() - INTERVAL '138 days'),
('post-014', 'htg-002', NOW() - INTERVAL '138 days', NOW() - INTERVAL '138 days'),
('post-015', 'htg-008', NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('post-015', 'htg-002', NOW() - INTERVAL '135 days', NOW() - INTERVAL '135 days'),
('post-016', 'htg-014', NOW() - INTERVAL '130 days', NOW() - INTERVAL '130 days'),
('post-019', 'htg-015', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('post-020', 'htg-016', NOW() - INTERVAL '115 days', NOW() - INTERVAL '115 days'),
('post-022', 'htg-009', NOW() - INTERVAL '105 days', NOW() - INTERVAL '105 days'),
('post-024', 'htg-005', NOW() - INTERVAL '95 days',  NOW() - INTERVAL '95 days');

-- ─────────────────────────────────────────────
-- 8. BẢNG: content.saved_posts (15 records)
-- ─────────────────────────────────────────────
INSERT INTO content.saved_posts (save_id, user_id, post_id, created_at, updated_at) VALUES
('sav-001', 'usr-001', 'post-006', NOW() - INTERVAL '155 days', NOW() - INTERVAL '155 days'),
('sav-002', 'usr-001', 'post-022', NOW() - INTERVAL '104 days', NOW() - INTERVAL '104 days'),
('sav-003', 'usr-002', 'post-015', NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('sav-004', 'usr-003', 'post-024', NOW() - INTERVAL '94 days',  NOW() - INTERVAL '94 days'),
('sav-005', 'usr-003', 'post-011', NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('sav-006', 'usr-004', 'post-020', NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('sav-007', 'usr-005', 'post-003', NOW() - INTERVAL '164 days', NOW() - INTERVAL '164 days'),
('sav-008', 'usr-006', 'post-015', NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('sav-009', 'usr-007', 'post-003', NOW() - INTERVAL '163 days', NOW() - INTERVAL '163 days'),
('sav-010', 'usr-008', 'post-020', NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('sav-011', 'usr-010', 'post-012', NOW() - INTERVAL '143 days', NOW() - INTERVAL '143 days'),
('sav-012', 'usr-011', 'post-024', NOW() - INTERVAL '94 days',  NOW() - INTERVAL '94 days'),
('sav-013', 'usr-014', 'post-015', NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('sav-014', 'usr-016', 'post-019', NOW() - INTERVAL '120 days', NOW() - INTERVAL '120 days'),
('sav-015', 'usr-020', 'post-020', NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days');

-- ─────────────────────────────────────────────
-- 9. BẢNG: content.stories (20 records - expires trong 24h)
-- ─────────────────────────────────────────────
INSERT INTO content.stories (story_id, user_id, media_url, media_type, caption, expires_at, created_at, updated_at) VALUES
('str-001', 'usr-001', 'https://picsum.photos/seed/story1/400/700',   'IMAGE', 'Good morning HCM City!',        NOW() + INTERVAL '20 hours', NOW() - INTERVAL '4 hours', NOW() - INTERVAL '4 hours'),
('str-002', 'usr-002', 'https://picsum.photos/seed/story2/400/700',   'IMAGE', 'Sang tao moi hom nay!',         NOW() + INTERVAL '18 hours', NOW() - INTERVAL '6 hours', NOW() - INTERVAL '6 hours'),
('str-003', 'usr-003', 'https://picsum.photos/seed/story3/400/700',   'IMAGE', 'Coffee & Code morning!',        NOW() + INTERVAL '16 hours', NOW() - INTERVAL '8 hours', NOW() - INTERVAL '8 hours'),
('str-004', 'usr-006', 'https://picsum.photos/seed/story4/400/700',   'IMAGE', 'Bua toi hom nay: Lau thai!',    NOW() + INTERVAL '14 hours', NOW() - INTERVAL '10 hours', NOW() - INTERVAL '10 hours'),
('str-005', 'usr-007', 'https://picsum.photos/seed/story5/400/700',   'IMAGE', 'Gaming marathon tonight!',      NOW() + INTERVAL '22 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
('str-006', 'usr-009', 'https://picsum.photos/seed/story6/400/700',   'IMAGE', 'Ca phau thuat sang nay xong!',  NOW() + INTERVAL '12 hours', NOW() - INTERVAL '12 hours', NOW() - INTERVAL '12 hours'),
('str-007', 'usr-010', 'https://picsum.photos/seed/story7/400/700',   'IMAGE', 'Sketch moi hom nay!',           NOW() + INTERVAL '21 hours', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
('str-008', 'usr-011', 'https://picsum.photos/seed/story8/400/700',   'IMAGE', 'Pull request xanh het roi!',    NOW() + INTERVAL '19 hours', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '5 hours'),
('str-009', 'usr-013', 'https://picsum.photos/seed/story9/400/700',   'IMAGE', 'Menu moi ra lo: Pho Sate!',     NOW() + INTERVAL '15 hours', NOW() - INTERVAL '9 hours', NOW() - INTERVAL '9 hours'),
('str-010', 'usr-014', 'https://picsum.photos/seed/story10/400/700',  'IMAGE', 'Meeting xong, di ca phe thoi!', NOW() + INTERVAL '17 hours', NOW() - INTERVAL '7 hours', NOW() - INTERVAL '7 hours'),
('str-011', 'usr-015', 'https://picsum.photos/seed/story11/400/700',  'IMAGE', 'Sunrise tren Fansipan!',         NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '25 hours', NOW() - INTERVAL '25 hours'),
('str-012', 'usr-016', 'https://picsum.photos/seed/story12/400/700',  'IMAGE', 'OOTD hom nay: Fall vibes!',     NOW() + INTERVAL '20 hours', NOW() - INTERVAL '4 hours', NOW() - INTERVAL '4 hours'),
('str-013', 'usr-017', 'https://picsum.photos/seed/story13/400/700',  'IMAGE', 'Hop board tuan nay xong!',      NOW() + INTERVAL '13 hours', NOW() - INTERVAL '11 hours', NOW() - INTERVAL '11 hours'),
('str-014', 'usr-018', 'https://picsum.photos/seed/story14/400/700',  'IMAGE', 'Stream tonight 8PM!',           NOW() + INTERVAL '23 hours', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
('str-015', 'usr-019', 'https://picsum.photos/seed/story15/400/700',  'IMAGE', 'Phien toa chieu nay!',          NOW() - INTERVAL '2 hours',  NOW() - INTERVAL '26 hours', NOW() - INTERVAL '26 hours'),
('str-016', 'usr-020', 'https://picsum.photos/seed/story16/400/700',  'IMAGE', 'Yoga sang mai! Join minh nhe!', NOW() + INTERVAL '11 hours', NOW() - INTERVAL '13 hours', NOW() - INTERVAL '13 hours'),
('str-017', 'usr-004', 'https://picsum.photos/seed/story17/400/700',  'IMAGE', 'Hoc bai cho ky thi tuan sau!',  NOW() + INTERVAL '10 hours', NOW() - INTERVAL '14 hours', NOW() - INTERVAL '14 hours'),
('str-018', 'usr-005', 'https://picsum.photos/seed/story18/400/700',  'IMAGE', 'Pitch day tomorrow!',           NOW() + INTERVAL '9 hours',  NOW() - INTERVAL '15 hours', NOW() - INTERVAL '15 hours'),
('str-019', 'usr-008', 'https://picsum.photos/seed/story19/400/700',  'IMAGE', 'Class dismissed!',              NOW() + INTERVAL '8 hours',  NOW() - INTERVAL '16 hours', NOW() - INTERVAL '16 hours'),
('str-020', 'usr-012', 'https://picsum.photos/seed/story20/400/700',  'IMAGE', 'New design drop!',              NOW() + INTERVAL '7 hours',  NOW() - INTERVAL '17 hours', NOW() - INTERVAL '17 hours');

-- ─────────────────────────────────────────────
-- 10. BẢNG: content.story_viewers (20 records)
-- ─────────────────────────────────────────────
INSERT INTO content.story_viewers (view_id, story_id, viewer_id, viewed_at, created_at, updated_at) VALUES
('svw-001', 'str-001', 'usr-002', NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours'),
('svw-002', 'str-001', 'usr-003', NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours'),
('svw-003', 'str-002', 'usr-001', NOW() - INTERVAL '5 hours',  NOW() - INTERVAL '5 hours',  NOW() - INTERVAL '5 hours'),
('svw-004', 'str-002', 'usr-006', NOW() - INTERVAL '5 hours',  NOW() - INTERVAL '5 hours',  NOW() - INTERVAL '5 hours'),
('svw-005', 'str-003', 'usr-001', NOW() - INTERVAL '7 hours',  NOW() - INTERVAL '7 hours',  NOW() - INTERVAL '7 hours'),
('svw-006', 'str-003', 'usr-011', NOW() - INTERVAL '6 hours',  NOW() - INTERVAL '6 hours',  NOW() - INTERVAL '6 hours'),
('svw-007', 'str-004', 'usr-001', NOW() - INTERVAL '9 hours',  NOW() - INTERVAL '9 hours',  NOW() - INTERVAL '9 hours'),
('svw-008', 'str-004', 'usr-013', NOW() - INTERVAL '8 hours',  NOW() - INTERVAL '8 hours',  NOW() - INTERVAL '8 hours'),
('svw-009', 'str-005', 'usr-016', NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '1 hour'),
('svw-010', 'str-005', 'usr-018', NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '1 hour',   NOW() - INTERVAL '1 hour'),
('svw-011', 'str-007', 'usr-012', NOW() - INTERVAL '2 hours',  NOW() - INTERVAL '2 hours',  NOW() - INTERVAL '2 hours'),
('svw-012', 'str-008', 'usr-003', NOW() - INTERVAL '4 hours',  NOW() - INTERVAL '4 hours',  NOW() - INTERVAL '4 hours'),
('svw-013', 'str-009', 'usr-006', NOW() - INTERVAL '8 hours',  NOW() - INTERVAL '8 hours',  NOW() - INTERVAL '8 hours'),
('svw-014', 'str-012', 'usr-007', NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours'),
('svw-015', 'str-012', 'usr-016', NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours',  NOW() - INTERVAL '3 hours'),
('svw-016', 'str-014', 'usr-016', NOW() - INTERVAL '30 mins',  NOW() - INTERVAL '30 mins',  NOW() - INTERVAL '30 mins'),
('svw-017', 'str-016', 'usr-008', NOW() - INTERVAL '12 hours', NOW() - INTERVAL '12 hours', NOW() - INTERVAL '12 hours'),
('svw-018', 'str-018', 'usr-001', NOW() - INTERVAL '14 hours', NOW() - INTERVAL '14 hours', NOW() - INTERVAL '14 hours'),
('svw-019', 'str-018', 'usr-009', NOW() - INTERVAL '13 hours', NOW() - INTERVAL '13 hours', NOW() - INTERVAL '13 hours'),
('svw-020', 'str-019', 'usr-004', NOW() - INTERVAL '15 hours', NOW() - INTERVAL '15 hours', NOW() - INTERVAL '15 hours');

-- ─────────────────────────────────────────────
-- 11. BẢNG: content.post_shares (10 records)
-- ─────────────────────────────────────────────
INSERT INTO content.post_shares (share_id, post_id, user_id, message, created_at, updated_at) VALUES
('shr-001', 'post-005', 'usr-001', 'Startup nay phat trien that tuyet voi! Ung ho anh Tuan!', NOW() - INTERVAL '159 days', NOW() - INTERVAL '159 days'),
('shr-002', 'post-009', 'usr-020', 'Cam on bac si, chia se de moi nguoi biet!',               NOW() - INTERVAL '149 days', NOW() - INTERVAL '149 days'),
('shr-003', 'post-011', 'usr-003', 'Open source Viet Nam len nao!',                           NOW() - INTERVAL '144 days', NOW() - INTERVAL '144 days'),
('shr-004', 'post-015', 'usr-014', 'Anh dep den nao! Photographer Viet qua gioi!',            NOW() - INTERVAL '134 days', NOW() - INTERVAL '134 days'),
('shr-005', 'post-020', 'usr-004', 'Bai viet rat hay, ai cung can doc!',                     NOW() - INTERVAL '114 days', NOW() - INTERVAL '114 days'),
('shr-006', 'post-022', 'usr-008', 'Thong tin huu ich cho suc khoe tim mach!',               NOW() - INTERVAL '104 days', NOW() - INTERVAL '104 days'),
('shr-007', 'post-021', 'usr-003', 'EduTech VN dang len! Chuc mung EduViet!',                NOW() - INTERVAL '109 days', NOW() - INTERVAL '109 days'),
('shr-008', 'post-024', 'usr-011', 'Bai hoc quy gia cho startup founder!',                   NOW() - INTERVAL '94 days',  NOW() - INTERVAL '94 days'),
('shr-009', 'post-006', 'usr-001', 'Pho HN ngon that! Phai an thu!',                         NOW() - INTERVAL '157 days', NOW() - INTERVAL '157 days'),
('shr-010', 'post-025', 'usr-003', '1000 stars rồi! Tự hào về cộng đồng open source VN!',    NOW() - INTERVAL '89 days',  NOW() - INTERVAL '89 days');
