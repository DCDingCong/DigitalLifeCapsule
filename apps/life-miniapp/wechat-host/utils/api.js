const runtime = require('./runtime')

function joinUrl(pathname) {
  const baseUrl = runtime.getApiBaseUrl()
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`
  return `${baseUrl}${normalizedPath}`
}

function getErrorMessage(data, statusCode) {
  if (typeof data === 'string' && data.trim())
    return data
  if (data && typeof data.message === 'string' && data.message.trim())
    return data.message
  if (data && typeof data.error === 'string' && data.error.trim())
    return data.error
  return `Request failed with status ${statusCode}`
}

function request(options) {
  return new Promise((resolve, reject) => {
    wx.request({
      data: options.data,
      header: {
        'content-type': 'application/json',
      },
      method: options.method || 'GET',
      timeout: 10000,
      url: joinUrl(options.path),
      success(response) {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(response.data)
          return
        }
        reject(new Error(getErrorMessage(response.data, response.statusCode)))
      },
      fail(error) {
        reject(new Error((error && error.errMsg) || '网络请求失败，请确认 life-hub 已启动。'))
      },
    })
  })
}

function getHealth() {
  return request({
    path: '/health',
  })
}

function resolveIdentity(payload) {
  return request({
    data: payload,
    method: 'POST',
    path: '/api/v1/identity/resolve',
  })
}

function listLives(userId) {
  const suffix = userId ? `?userId=${encodeURIComponent(userId)}` : ''
  return request({
    path: `/api/v1/lives${suffix}`,
  })
}

function readRelation(payload) {
  return request({
    data: payload,
    method: 'POST',
    path: '/api/v1/relations/read',
  })
}

function readContextMemories(payload) {
  return request({
    data: payload,
    method: 'POST',
    path: '/api/v1/memories/read',
  })
}

function sendTurn(payload) {
  return request({
    data: payload,
    method: 'POST',
    path: '/api/v1/sessions/turn',
  })
}

module.exports = {
  getHealth,
  listLives,
  readContextMemories,
  readRelation,
  resolveIdentity,
  sendTurn,
}
