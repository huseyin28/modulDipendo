const axios = require('axios')

const CACHE_TTL = 5 * 60 * 1000
const cache = new Map() // token -> bu zamana kadar geçerli say

function getCookie(req, name) {
    const m = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'))
    return m ? decodeURIComponent(m[1]) : null
}

function getToken(req) {
    return req.headers.authorization || getCookie(req, 'token')
}

async function isValid(req, token) {
    const tokenExp = Number(getCookie(req, 'token_exp')) || Infinity
    if (Date.now() >= tokenExp) return false

    const cached = cache.get(token)
    if (cached && cached > Date.now()) return true

    try {
        await axios.get('https://app.dipendo.com/api/purchase-items?limit=1', {
            headers: { Authorization: token },
            timeout: 5000
        })
        cache.set(token, Math.min(Date.now() + CACHE_TTL, tokenExp))
        return true
    } catch (err) {
        cache.delete(token)
        return false
    }
}

setInterval(() => {
    const now = Date.now()
    for (const [t, exp] of cache) if (exp < now) cache.delete(t)
}, CACHE_TTL)

async function requireAuth(req, res, next) {
    const token = getToken(req)
    if (token && await isValid(req, token)) {
        req.token = token
        return next()
    }
    const isApi = req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/uploads') || req.xhr
    if (isApi) return res.status(401).json({ error: 'Oturum geçersiz' })
    return res.redirect('/login')
}

module.exports = { requireAuth, getToken, isValid }