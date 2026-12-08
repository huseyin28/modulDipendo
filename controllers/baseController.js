const axios = require('axios');
let connection = require('./DBManager')
let ResponseObj = require('./ResponseObj')


class baseController {
    static async login(req, res) {
        const { username, password } = req.body
        try {
            const response = await axios.post('https://app.dipendo.com/oauth/token', {
                username, password,
                grant_type: 'password',
                client_id: 'DipendoWeb'
            })
            const { token_type, access_token, expires_in } = response.data
            const key = token_type + ' ' + access_token
            const expiresAt = Date.now() + expires_in * 1000      // Dipendo: 30 gün

            const opts = { sameSite: 'lax', expires: new Date(expiresAt) }
            res.cookie('token', key, { ...opts, httpOnly: true })
            res.cookie('token_exp', String(expiresAt), opts)

            res.json({ key, expiresAt })
        } catch (error) {
            res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı' })   // artık 200 değil
        }
    }

    static async getQRCodeList(req, res) {
        let response = new ResponseObj()
        try {
            connection.query('SELECT * FROM qrcodeprint WHERE isprint = 0 GROUP BY kimlik', (err, result) => {
                if (err) {
                    response.setError(err);
                } else {
                    response.setData(result);
                }
                res.json(response);
            });
        }
        catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async printQRCode(req, res) {
        let response = new ResponseObj()
        try {
            connection.query('UPDATE qrcodeprint SET isprint = 1 WHERE isprint = 0', (err, result) => {
                if (err) {
                    response.setError(err);
                }
                else {
                    response.setData({ updatedCount: result.affectedRows });
                }
                res.json(response);
            });
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async addQRCode(req, res) {
        let response = new ResponseObj()
        try {
            const { codes } = req.body;

            if (!Array.isArray(codes) || codes.length === 0) {
                response.setError('Codes must be a non-empty array');
                return res.json(response);
            }

            const values = codes.map(code => [code, 0]);
            console.log(values);
            connection.query('INSERT INTO qrcodeprint (kimlik, isprint) VALUES ?', [values], (err, result) => {
                if (err) {
                    response.setError(err);
                } else {
                    response.setData({ insertedCount: result.affectedRows, codes });
                }
                res.json(response);
            });
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async deleteQRCode(req, res) {
        let response = new ResponseObj()
        try {
            const { id } = req.params;
            connection.query('DELETE FROM qrcodeprint WHERE id = ?', [id], (err, result) => {
                if (err) {
                    response.setError(err);
                } else {
                    response.setData({ deletedCount: result.affectedRows });
                }
                res.json(response);
            });
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async getpurchaseItem(req, res) {
        let response = new ResponseObj()
        try {
            connection.query('SELECT * FROM purchaseItems WHERE purchaseItemId = ?', [req.params.purchaseItemId], (err, result) => {
                if (err) {
                    response.setError(err);
                } else if (!result || result.length === 0) {
                    response.setError('Kayıt bulunamadı');
                } else {
                    response.setData(result[0]);
                }
                res.json(response);
            });
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async updateKonum(req, res) {
        let response = new ResponseObj()
        try {
            const { purchaseItemId, location } = req.body;
            connection.query('SELECT * FROM purchaseItems WHERE purchaseItemId = ?', [purchaseItemId], (err, result) => {
                if (err) {
                    response.setError(err);
                    return res.json(response); // sadece burada gönder
                }
                if (!result || result.length === 0) {
                    connection.query(`INSERT INTO purchaseItems (purchaseItemId, location) VALUES (?, ?)`, [purchaseItemId, location], (err, result) => {
                        if (err) {
                            response.setError(err);
                        } else {
                            response.setData({ purchaseItemId, location });
                        }
                        return res.json(response); // sadece burada gönder
                    });
                } else {
                    connection.query(`UPDATE purchaseItems SET location = ? WHERE purchaseItemId = ?`, [location, purchaseItemId], (err, result) => {
                        if (err) {
                            response.setError(err);
                        } else {
                            response.setData({ purchaseItemId, location });
                        }
                        return res.json(response); // sadece burada gönder
                    });
                }
            });
        } catch (error) {
            response.setError(error.message);
            return res.json(response);
        }
    }
}

module.exports = baseController