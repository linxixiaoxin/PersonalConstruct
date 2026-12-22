export class PublicError extends Error {}
export function ensure(value, message = '请求格式不正确') {
  if (!value) throw new PublicError(message)
}
