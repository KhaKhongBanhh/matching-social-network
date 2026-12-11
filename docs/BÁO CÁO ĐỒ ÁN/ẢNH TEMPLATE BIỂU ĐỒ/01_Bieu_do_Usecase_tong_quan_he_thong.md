# 1. Biểu đồ Usecase tổng quan hệ thống (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.1 — Báo cáo Đồ án tốt nghiệp**  
> **Đề tài:** Hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội (Matching social network)  
> **Khớp chính xác 100%** với sơ đồ Use Case tổng quan đã chốt (2 tác nhân, 12 Use Case).

---

## 1. Danh mục 2 Tác nhân & 12 Use Case (Chuẩn làm gốc cho toàn bộ các biểu đồ 2.4.2 – 2.4.5)

| STT | Mã UC | Tên Use Case (khớp chính xác sơ đồ) | Tác nhân | Quan hệ trong sơ đồ |
| :-: | :---: | :--- | :--- | :--- |
| 1 | **UC01** | Đăng kí tài khoản | Người dùng (User) | Nối trực tiếp từ `Người dùng (User)` |
| 2 | **UC02** | Đăng nhập hệ thống | Người dùng (User) | Nối trực tiếp từ `Người dùng (User)` |
| 3 | **UC03** | Xem thông báo | Người dùng (User) | Nối từ `Đăng nhập hệ thống` |
| 4 | **UC04** | Quản lý bạn bè | Người dùng (User) | Nối từ `Đăng nhập hệ thống` |
| 5 | **UC05** | Tương tác với bài viết | Người dùng (User) | Nối từ `Đăng nhập hệ thống`; `<<Include>>` UC06 |
| 6 | **UC06** | Quản lý bình luận | Người dùng (User) | Được `<<Include>>` từ `Tương tác với bài viết` |
| 7 | **UC07** | Chỉnh sửa thông tin cá nhân | Người dùng (User) | Nối từ `Đăng nhập hệ thống` |
| 8 | **UC08** | Tương tác với câu chuyện (story) | Người dùng (User) | Nối từ `Đăng nhập hệ thống` |
| 9 | **UC09** | Nhắn tin, gọi điện | Người dùng (User) | Nối từ `Đăng nhập hệ thống` |
| 10 | **UC10** | Chức năng hẹn hò | Người dùng (User) | Nối từ `Đăng nhập hệ thống` |
| 11 | **UC11** | Đăng nhập quản trị viên | Quản trị viên (Admin) | Nối trực tiếp từ `Quản trị viên (Admin)` |
| 12 | **UC12** | Quản lý cho quản trị viên | Quản trị viên (Admin) | Nối từ `Đăng nhập quản trị viên` |

---

## 2. Code PlantUML — Biểu đồ Usecase tổng quan hệ thống (Khớp ảnh đã vẽ)

```plantuml
@startuml UseCase_TongQuan_HeThong
left to right direction
skinparam shadowing false
skinparam packageStyle rectangle

' === Màu sắc Visual Paradigm (khớp ảnh mẫu đã vẽ) ===
skinparam rectangle {
  BackgroundColor #7CCBF2
  BorderColor #1F4E79
  BorderThickness 1.5
  FontStyle bold
  FontColor #000000
}
skinparam usecase {
  BackgroundColor #8FD3F4
  BorderColor #1F4E79
  BorderThickness 1.2
  FontColor #000000
  FontSize 12
}
skinparam actor {
  BackgroundColor #8FD3F4
  BorderColor #1F4E79
  FontColor #000000
}
skinparam arrow {
  Color #1F4E79
  FontSize 11
}

actor "Người dùng\n(User)" as User
actor "Quản trị viên\n(Admin)" as Admin

rectangle "Hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội\n(Matching social network)" {
  usecase "Đăng kí tài khoản" as UC01
  usecase "Đăng nhập hệ thống" as UC02

  usecase "Xem thông báo" as UC03
  usecase "Quản lý bạn bè" as UC04
  usecase "Tương tác với bài viết" as UC05
  usecase "Quản lý bình luận" as UC06
  usecase "Chỉnh sửa thông tin cá nhân" as UC07
  usecase "Tương tác với câu chuyện (story)" as UC08
  usecase "Nhắn tin, gọi điện" as UC09
  usecase "Chức năng hẹn hò" as UC10

  usecase "Đăng nhập quản trị viên" as UC11
  usecase "Quản lý cho quản trị viên" as UC12
}

' === Liên kết phía Người dùng (User) ===
User -- UC01
User -- UC02

UC02 -- UC03
UC02 -- UC04
UC02 -- UC05
UC02 -- UC07
UC02 -- UC08
UC02 -- UC09
UC02 -- UC10

UC05 ..> UC06 : <<Include>>

' === Liên kết phía Quản trị viên (Admin) ===
UC11 -- Admin
UC11 -- UC12

@enduml
```
