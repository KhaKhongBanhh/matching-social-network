# 1. Biểu đồ Usecase tổng quan hệ thống (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.1 — Báo cáo Đồ án tốt nghiệp**  
> **Đề tài:** Xây dựng hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội (Matching Social Network)  
> **Đối chiếu template:** `Biểu đồ usecase tổng quan hệ thống.png` (Visual Paradigm)

---

## 1. Xác định Tác nhân (Actors) & Phạm vi

Khớp với **Mục 2.2.1** trong báo cáo đồ án và hệ thống phân quyền `account.accounts.role (USER | ADMIN)`:

| Tác nhân | Tên tiếng Anh | Vai trò trong hệ thống |
| :--- | :--- | :--- |
| **Người dùng** | `User` | Tác nhân chính sử dụng các chức năng mạng xã hội (hồ sơ, bài viết, story, bình luận, cảm xúc, kết bạn, nhắn tin, gọi thoại/video, tìm kiếm, thông báo, cài đặt) và phân hệ hẹn hò tích hợp gợi ý tương thích AI. |
| **Quản trị viên** | `Admin` | Tác nhân quản trị vận hành hệ thống: đăng nhập khu vực quản trị, theo dõi và quản lý trạng thái tài khoản, xem và xử lý báo cáo vi phạm, xử lý khiếu nại, kiểm duyệt nội dung có dấu hiệu độc hại từ log AI và quản lý điểm tin cậy (Trust Score). |

---

## 2. Danh mục 24 Use Case tổng quan (Ánh xạ 1-1 với Biểu đồ Tuần tự)

| Mã UC | Nhóm chức năng | Tên Use Case | Tác nhân | Quan hệ UML |
| :--- | :--- | :--- | :--- | :--- |
| **UC01** | Xác thực & Tài khoản | Đăng ký tài khoản | Người dùng | `<<include>>` UC02 |
| **UC02** | Xác thực & Tài khoản | Xác thực email | Người dùng | Được include từ UC01 |
| **UC03** | Xác thực & Tài khoản | Đăng nhập hệ thống | Người dùng, Quản trị viên | Use Case trung tâm xác thực |
| **UC04** | Xác thực & Tài khoản | Quên mật khẩu và đặt lại mật khẩu | Người dùng | `<<extend>>` UC03 |
| **UC05** | Xác thực & Tài khoản | Đăng xuất và quản lý phiên đăng nhập | Người dùng, Quản trị viên | `<<include>>` UC03 |
| **UC06** | Xác thực & Tài khoản | Quản lý hồ sơ cá nhân và quyền riêng tư | Người dùng | `<<include>>` UC03 |
| **UC07** | Xác thực & Tài khoản | Cài đặt tài khoản và quyền dữ liệu AI | Người dùng | `<<include>>` UC03 |
| **UC08** | Bạn bè | Quản lý kết bạn | Người dùng | `<<include>>` UC03 |
| **UC09** | Bạn bè | Chặn và bỏ chặn người dùng | Người dùng | `<<include>>` UC03 |
| **UC10** | Nội dung MXH | Xem bảng tin và chi tiết bài viết | Người dùng | `<<include>>` UC03 |
| **UC11** | Nội dung MXH | Quản lý bài viết | Người dùng | `<<include>>` UC03 |
| **UC12** | Nội dung MXH | Tương tác bài viết (cảm xúc, lưu, chia sẻ) | Người dùng | `<<extend>>` UC10 |
| **UC13** | Nội dung MXH | Quản lý bình luận | Người dùng | `<<extend>>` UC10 |
| **UC14** | Nội dung MXH | Quản lý câu chuyện (Story 24h) | Người dùng | `<<include>>` UC03 |
| **UC15** | Tìm kiếm | Tìm kiếm người dùng, bài viết và hashtag | Người dùng | `<<include>>` UC03 |
| **UC16** | Nhắn tin & Cuộc gọi | Quản lý hội thoại và nhóm chat | Người dùng | `<<include>>` UC03 |
| **UC17** | Nhắn tin & Cuộc gọi | Nhắn tin thời gian thực | Người dùng | `<<include>>` UC16 |
| **UC18** | Nhắn tin & Cuộc gọi | Gọi âm thanh và gọi video (WebRTC) | Người dùng | `<<extend>>` UC16 |
| **UC19** | Thông báo | Xem và quản lý thông báo thời gian thực | Người dùng | `<<include>>` UC03 |
| **UC20** | Hẹn hò & AI Matching | Quản lý hồ sơ hẹn hò và bộ lọc tiêu chí | Người dùng | `<<include>>` UC03 |
| **UC21** | Hẹn hò & AI Matching | Xem gợi ý tương thích AI và tương tác vuốt | Người dùng | `<<include>>` UC20 |
| **UC22** | Hẹn hò & AI Matching | Quản lý tương hợp và trò chuyện hẹn hò | Người dùng | `<<extend>>` UC21, `<<include>>` UC17 |
| **UC23** | An toàn & Quản trị | Báo cáo vi phạm và gửi khiếu nại | Người dùng | `<<include>>` UC03 |
| **UC24** | An toàn & Quản trị | Quản trị tài khoản và kiểm duyệt nội dung | Quản trị viên | `<<include>>` UC03 |

> **Lưu ý khi vẽ trên Visual Paradigm:** Để giữ sơ đồ gọn gàng giống hệt template `Biểu đồ usecase tổng quan hệ thống.png` (tránh rối hàng chục đường mũi tên trỏ về `Đăng nhập`), có thể nối Actor `Người dùng` tới `Đăng nhập hệ thống`, rồi từ `Đăng nhập hệ thống` nối sang các nhóm chức năng chính (giống cách template nối `Khách hàng -> Đăng nhập khách hàng -> Đặt món trực tuyến / Đặt bàn trực tuyến / Đăng xuất`), hoặc dùng `<<include>>` chuẩn UML ở các điểm quan trọng như mã PlantUML dưới đây.

---

## 3. Code PlantUML — Biểu đồ Usecase tổng quan hệ thống (1 biểu đồ chung)

```plantuml
@startuml UseCase_TongQuan_HeThong
left to right direction
skinparam shadowing false
skinparam linetype ortho
skinparam packageStyle rectangle

' === Màu sắc mô phỏng Visual Paradigm (giống ảnh template) ===
skinparam rectangle {
  BackgroundColor #A8CBEF
  BorderColor #1F4E79
  BorderThickness 1.5
  FontStyle bold
  FontColor #000000
}
skinparam usecase {
  BackgroundColor #C5DDF7
  BorderColor #1F4E79
  BorderThickness 1.2
  FontColor #000000
  FontSize 12
}
skinparam actor {
  BackgroundColor #9BC2E6
  BorderColor #1F4E79
  FontColor #000000
  FontStyle bold
}
skinparam arrow {
  Color #1F4E79
  FontSize 11
}

actor "Người dùng\n(User)" as User
actor "Quản trị viên\n(Admin)" as Admin

rectangle "Hệ thống Mạng xã hội tích hợp Hẹn hò (Matching Social Network)" {

  ' --- Nhóm 1: Xác thực & Tài khoản ---
  usecase "UC01: Đăng ký\ntài khoản" as UC01
  usecase "UC02: Xác thực\nemail" as UC02
  usecase "UC03: Đăng nhập\nhệ thống" as UC03
  usecase "UC04: Quên mật khẩu &\nĐặt lại mật khẩu" as UC04
  usecase "UC05: Đăng xuất &\nQuản lý phiên" as UC05
  usecase "UC06: Quản lý hồ sơ cá nhân\n& Quyền riêng tư" as UC06
  usecase "UC07: Cài đặt tài khoản &\nQuyền dữ liệu AI" as UC07

  ' --- Nhóm 2: Bạn bè ---
  usecase "UC08: Quản lý\nkết bạn" as UC08
  usecase "UC09: Chặn và\nbỏ chặn người dùng" as UC09

  ' --- Nhóm 3: Nội dung Mạng xã hội ---
  usecase "UC10: Xem bảng tin &\nChi tiết bài viết" as UC10
  usecase "UC11: Quản lý\nbài viết" as UC11
  usecase "UC12: Tương tác bài viết\n(Cảm xúc, Lưu, Chia sẻ)" as UC12
  usecase "UC13: Quản lý\nbình luận" as UC13
  usecase "UC14: Quản lý\ncâu chuyện (Story)" as UC14

  ' --- Nhóm 4: Tìm kiếm ---
  usecase "UC15: Tìm kiếm người dùng,\nbài viết & hashtag" as UC15

  ' --- Nhóm 5: Nhắn tin & Cuộc gọi ---
  usecase "UC16: Quản lý hội thoại\n& Nhóm chat" as UC16
  usecase "UC17: Nhắn tin\nthời gian thực" as UC17
  usecase "UC18: Gọi âm thanh &\nGọi video (WebRTC)" as UC18

  ' --- Nhóm 6: Thông báo ---
  usecase "UC19: Xem & Quản lý\nthông báo thời gian thực" as UC19

  ' --- Nhóm 7: Hẹn hò & AI Matching ---
  usecase "UC20: Quản lý hồ sơ hẹn hò\n& Bộ lọc tiêu chí" as UC20
  usecase "UC21: Xem gợi ý tương thích AI\n& Tương tác vuốt" as UC21
  usecase "UC22: Quản lý tương hợp &\nTrò chuyện hẹn hò" as UC22

  ' --- Nhóm 8: Báo cáo & Quản trị ---
  usecase "UC23: Báo cáo vi phạm\n& Gửi khiếu nại" as UC23
  usecase "UC24: Quản trị tài khoản &\nKiểm duyệt nội dung" as UC24
}

' === Liên kết Actor: Người dùng (bên trái) ===
User -- UC01
User -- UC03
User -- UC05
User -- UC06
User -- UC07
User -- UC08
User -- UC09
User -- UC10
User -- UC11
User -- UC14
User -- UC15
User -- UC16
User -- UC19
User -- UC20
User -- UC23

' === Liên kết Actor: Quản trị viên (bên phải) ===
UC03 -- Admin
UC05 -- Admin
UC24 -- Admin

' === Quan hệ <<include>> và <<extend>> ===
UC01 ..> UC02 : <<include>>
UC04 ..> UC03 : <<extend>>

UC12 ..> UC10 : <<extend>>
UC13 ..> UC10 : <<extend>>

UC17 ..> UC16 : <<include>>
UC18 ..> UC16 : <<extend>>

UC21 ..> UC20 : <<include>>
UC22 ..> UC21 : <<extend>>
UC22 ..> UC17 : <<include>>

UC24 ..> UC23 : <<include>>

@enduml
```

---

## 4. Hướng dẫn vẽ lại trên Visual Paradigm cho đẹp và đúng chuẩn template

1. **Tạo sơ đồ mới:** Chọn `Diagram -> New -> Use Case Diagram`.
2. **Khung hệ thống (System Boundary):** Kéo một `System` lớn đặt tiêu đề `Hệ thống Mạng xã hội tích hợp Hẹn hò (Matching Social Network)`, tô nền xanh dương nhạt (`#A8CBEF`) giống khung `M1` trong ảnh template.
3. **Bố trí 2 tác nhân đối xứng:**
   - Bên **trái** khung: Actor `Người dùng (User)`.
   - Bên **phải** khung: Actor `Quản trị viên (Admin)`.
4. **Sắp xếp các hình elip Use Case bên trong khung theo 2 cột để không bị chồng chéo dây:**
   - **Cột trái** (nối trực tiếp từ `Người dùng`): `UC01`, `UC03`, `UC05`, `UC06`, `UC07`, `UC08`, `UC09`, `UC10`, `UC11`, `UC14`, `UC15`, `UC16`, `UC19`, `UC20`, `UC23`.
   - **Cột phải** (các Use Case `<<include>>` / `<<extend>>` và phía `Quản trị viên`): `UC02`, `UC04`, `UC12`, `UC13`, `UC17`, `UC18`, `UC21`, `UC22`, `UC24`.
5. **Quy tắc mũi tên chuẩn UML 2.5 (tránh lỗi hay bị hỏi khi bảo vệ):**
   - `A ..> B : <<include>>`: Thực hiện `A` **bắt buộc** bao gồm `B` (ví dụ: `UC01 Đăng ký` `<<include>>` `UC02 Xác thực email`; `UC21 Xem gợi ý & Vuốt` `<<include>>` `UC20 Hồ sơ hẹn hò`).
   - `B ..> A : <<extend>>`: `B` là nhánh mở rộng **tùy chọn** từ `A` (ví dụ: `UC04 Quên mật khẩu` `<<extend>>` `UC03 Đăng nhập`; `UC12 Tương tác bài viết` & `UC13 Bình luận` `<<extend>>` `UC10 Xem bảng tin`; `UC18 Gọi điện/Video` `<<extend>>` `UC16 Quản lý hội thoại`; `UC22 Tương hợp & Chat hẹn hò` `<<extend>>` `UC21 Tương tác vuốt`).
6. **Ghi chú phạm vi triển khai thực tế:**
   - Các Use Case `UC01`–`UC22` đã được triển khai đầy đủ trên cả Backend (Node.js/Express/Socket.IO/PostgreSQL) và Frontend (React 19).
   - Các Use Case `UC23`–`UC24` và nhánh AI Matching nâng cao đã có đầy đủ thiết kế CSDL (schema `ai_data`, `account.admin_profiles`) và mô hình AI thử nghiệm độc lập (`ml/`), sẵn sàng tích hợp đồng bộ vào hệ thống lõi.
