# Hồ sơ mở rộng và sở thích

Backend local 2026-11-03, branch `codex/frontend-profile-details` từ `440ce88`.
Không migration hoặc dependency mới; chưa push/merge/deploy.

`PUT /api/v1/account/me/profile` cần access token. Chỉ cập nhật các field có trong
payload: `phone_number`, `relationship_status`, `education`, `work`, `interests`.
Identity lấy từ token, không lấy từ body; privacy/basic user/media giữ nguyên.
Response thêm `user_id` để frontend xác nhận đúng người nhận trước khi publish.

| Field | Validation |
| --- | --- |
| phone_number | Chuỗi tối đa 20 ký tự, có ít nhất một chữ số; cho số, +, -, khoảng trắng, () |
| relationship_status | Chuỗi tùy chọn tối đa 50 ký tự, không ép enum mới |
| education, work | Chuỗi tùy chọn tối đa 500 Unicode code points |
| interests | Mảng tối đa 10 chuỗi, mỗi mục 1–40 Unicode code points |

Bốn text field trim; null/chuỗi rỗng/khoảng trắng thành null. Omitted field giữ
nguyên. Interests clear bằng `[]`; null không phải mảng hợp lệ. Interests chuẩn hóa
NFC, trim/gộp whitespace, từ chối mục rỗng và trùng không phân biệt hoa/thường.
Không ép kiểu number/boolean/object thành text. Payload phải là JSON object;
validation hoàn tất trước SQL update nên field hợp lệ không bị ghi khi field khác lỗi.
Không thay đổi dữ liệu cũ hoặc tự cắt nội dung dài. Giá trị cũ vượt giới hạn chỉ cần
sửa khi chính field đó được gửi. Một SQL update chỉ ghi các field cho phép; nhiều
thiết bị cùng sửa một field dùng giá trị commit cuối, chưa có ETag/version.

Đã pass `server: npm.cmd run test:profile-details:unit` (4 tests) và
`client: node scripts/profileDetailsIntegration.cjs` với API/DB thật: hai user tạm,
trim/null/empty/Unicode boundaries/type/count/duplicates, partial và invalid atomicity,
ownership/role/privacy/basic/media isolation. Phone không xuất hiện trong endpoint
xem profile người khác. Cleanup chỉ tài khoản/user/profile của lần chạy.
Luồng frontend, kiểm thử session/browser và giới hạn:
[FRONTEND_PROFILE_DETAILS.md](../../client/docs/FRONTEND_PROFILE_DETAILS.md).
