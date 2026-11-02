import { useAuth } from '../auth/useAuth.js'
import Avatar from '../../components/ui/Avatar.jsx'

export default function MyProfilePage() {
  const { account, user, profile } = useAuth()
  const name = user?.full_name || account.username
  return <section>
    <p className="eyebrow">KHÔNG GIAN CỦA BẠN</p><h1>Trang cá nhân</h1>
    <p className="page-description">Thông tin tài khoản của bạn.</p>
    <div className="my-profile-card">
      <div className="my-profile-heading"><Avatar url={user?.avatar_url} name={name} /><div><h2>{name}</h2><p>@{account.username}</p></div></div>
      {user?.bio && <p className="profile-bio">{user.bio}</p>}
      <dl className="profile-fields"><div><dt>Email</dt><dd>{account.email}</dd></div><div><dt>Xác thực email</dt><dd>{account.is_email_verified ? 'Đã xác thực' : 'Chưa xác thực'}</dd></div>{user?.location && <div><dt>Nơi sống</dt><dd>{user.location}</dd></div>}{profile?.education && <div><dt>Học vấn</dt><dd>{profile.education}</dd></div>}</dl>
      {profile?.interests?.length > 0 && <div className="profile-interests"><h3>Sở thích</h3><ul>{profile.interests.map(interest => <li key={interest}>{interest}</li>)}</ul></div>}
      <p className="profile-readonly-note">Chỉnh sửa hồ sơ sẽ được bổ sung ở bước tiếp theo.</p>
    </div>
  </section>
}
