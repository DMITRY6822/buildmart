module.exports = (ctx) => {
  if (ctx.state.user?.role?.type === 'editor') return true
  const status = ctx.request.query.status
  return ctx.request.method === 'GET' && (status === undefined || status === 'published')
}
