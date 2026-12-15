import { isUserProfilePath } from '../../services/userProfilePath.js'
import { isPostPath } from '../../services/postPath.js'
import { isMessagePath } from '../messages/messageService.js'

const privatePaths = new Set(['/feed', '/friends', '/messages', '/dating', '/profile', '/search', '/notifications', '/settings', '/saved', '/safety'])

export function safeReturnTo(value) {
  // Accept only known app pages; never redirect a successful login off-site.
  if (typeof value !== 'string' || value.includes('\\') || [...value].some(character => character.charCodeAt(0) < 32)) return '/feed'
  const path = value.split(/[?#]/)[0]
  return privatePaths.has(path) || isUserProfilePath(path) || isPostPath(path) || isMessagePath(path) ? value : '/feed'
}
