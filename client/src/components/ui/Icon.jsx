import {
  ArrowLeft, ArrowRight, Bell, Bookmark, Check, ChevronDown, Compass,
  Ellipsis, Eye, EyeOff, Globe2, Heart, House, Image, Info, Link,
  LockKeyhole, LogOut, MessageCircle, Newspaper, RefreshCw, Search,
  Send, Settings2, Share2, ShieldCheck, Smile, Sparkles, SquarePen, ThumbsUp,
  UserRound, UsersRound, X, Video, VideoOff, Mic, MicOff, Phone, PhoneOff, PhoneIncoming,
} from 'lucide-react'

const icons = {
  arrow: ArrowRight, back: ArrowLeft, bell: Bell, bookmark: Bookmark,
  check: Check, chevron: ChevronDown, close: X, compass: Compass,
  compose: SquarePen, eye: Eye, eyeOff: EyeOff, feed: Newspaper,
  globe: Globe2, heart: Heart, home: House, image: Image, info: Info,
  interests: Sparkles, link: Link, lock: LockKeyhole, logout: LogOut,
  message: MessageCircle, more: Ellipsis, people: UsersRound,
  person: UserRound, refresh: RefreshCw, search: Search, send: Send,
  settings: Settings2, shield: ShieldCheck, smile: Smile, spark: Sparkles,
  thumb: ThumbsUp, share: Share2,
  video: Video, videoOff: VideoOff, mic: Mic, micOff: MicOff,
  phone: Phone, phoneOff: PhoneOff, phoneIncoming: PhoneIncoming,
}

// Semantic names keep feature components independent of the icon library.
export default function Icon({ name, size = 22, ...props }) {
  const Glyph = icons[name] || Sparkles
  return <Glyph size={size} strokeWidth={1.65} aria-hidden="true" {...props} />
}
