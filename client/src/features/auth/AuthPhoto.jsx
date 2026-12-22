import gatheringPhoto from '../../assets/auth-gathering.webp'

export default function AuthPhoto() {
  return <div className="auth-photo" aria-hidden="true">
    <img src={gatheringPhoto} alt="" fetchPriority="high" />
    <p>Một lời chào.<br /><em>Một khởi đầu mới.</em></p>
  </div>
}
