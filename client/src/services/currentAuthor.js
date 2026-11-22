// Cached post/comment DTOs may still refer to the old, now deleted avatar file.
export function currentAuthor(author, authorId, currentUser) {
  return currentUser?.user_id && currentUser.user_id === authorId ? { ...author, full_name: currentUser.full_name,
    avatar_url: currentUser.avatar_url ?? null } : author || {}
}
