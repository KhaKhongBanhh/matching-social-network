export const navigation = [
  { to: '/', label: 'Tổng quan', icon: 'home' },
  { to: '/feed', label: 'Bảng tin', icon: 'feed' },
  { to: '/friends', label: 'Bạn bè', icon: 'people' },
  { to: '/messages', label: 'Tin nhắn', icon: 'message' },
  { to: '/dating', label: 'Hẹn hò', icon: 'heart' },
]

export const featurePages = {
  feed: { title: 'Bảng tin', icon: 'feed', description: 'Nơi những câu chuyện hằng ngày trở thành điểm bắt đầu của một cuộc trò chuyện.', detail: 'Bài viết, hình ảnh, bình luận và cảm xúc sẽ xuất hiện tại đây khi tính năng bảng tin hoàn thành.' },
  friends: { title: 'Bạn bè', icon: 'people', description: 'Giữ liên lạc với những người bạn quý mến và mở rộng vòng kết nối của mình.', detail: 'Danh sách bạn bè, lời mời kết bạn và gợi ý kết nối sẽ được bổ sung tại đây.' },
  messages: { title: 'Tin nhắn', icon: 'message', description: 'Một lời chào nhỏ cũng có thể bắt đầu một câu chuyện lớn.', detail: 'Danh sách cuộc trò chuyện và nhắn tin trực tiếp sẽ được bổ sung tại đây.' },
  dating: { title: 'Hẹn hò', icon: 'heart', description: 'Khám phá những người có cùng mong muốn, theo nhịp của riêng bạn.', detail: 'Hồ sơ hẹn hò, khám phá và danh sách tương hợp sẽ được bổ sung tại đây.' },
  profile: { title: 'Trang cá nhân', icon: 'person', description: 'Một không gian kể câu chuyện của riêng bạn.', detail: 'Thông tin cá nhân, ảnh đại diện và chỉnh sửa hồ sơ sẽ được bổ sung sau luồng đăng nhập.' },
  search: { title: 'Tìm kiếm', icon: 'search', description: 'Tìm một người bạn, một câu chuyện hoặc một sở thích chung.', detail: 'Tìm kiếm người dùng và bài viết sẽ được bổ sung tại đây.' },
  notifications: { title: 'Thông báo', icon: 'bell', description: 'Theo dõi những điều mới trong các kết nối của bạn.', detail: 'Thông báo về tương tác, lời mời và tin nhắn sẽ được bổ sung tại đây.' },
}
