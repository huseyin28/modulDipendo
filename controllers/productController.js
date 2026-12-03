let connection = require('./DBManager')
const fs = require('node:fs');
const path = require('node:path');
let ResponseObj = require('./ResponseObj')

// Callback tabanlı havuzu Promise arayüzüne çevirir (DBManager.js'e dokunmaya gerek yok)
const db = connection.promise()

const PRODUCT_IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'products')
const ALLOWED_IMG_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif']
const PRODUCT_ADD_FIELDS = ['id', 'groupId', 'isActive', 'name', 'propertyValues', 'unitMass', 'unitOfMass', 'shortName', 'images', 'brand']

// Kullanıcıya olduğu gibi gösterilebilecek hatalar
class UserError extends Error { }

function fail(response, error) {
    response.setError(error) // konsola loglar
    // Sadece kullanıcıya yönelik hatalar olduğu gibi gösterilir; DB/sistem hata detayı istemciye gitmez
    if (error instanceof UserError) {
        response.message = error.message
        response.error = error.message
    } else {
        response.error = response.message
    }
}


class Product {
    static async getByGroupId(req, res) {
        let response = new ResponseObj()
        let sqlString = 'SELECT id, name, shortName FROM products WHERE groupId=?'
        let sqlParams = [req.params.groupId]
        if (req.query.text != null && req.query.text != '') {
            // Arama metni parametre olarak geçiliyor (eskiden SQL'e doğrudan ekleniyordu: SQL injection)
            sqlString += ' AND name LIKE ?'
            sqlParams.push(`%${req.query.text}%`)
        }
        if (req.query.nonImg == "2") {
            sqlString += ` AND images LIKE '[]'`
        } else if (req.query.nonImg == "1") {
            sqlString += ` AND images NOT LIKE '[]'`
        }
        try {
            connection.query(sqlString, sqlParams, function (error, results, fields) {
                if (error)
                    response.setError(error)
                else
                    response.setData(results)
                res.json(response)
            });
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async add(req, res) {
        let response = new ResponseObj()
        try {
            // Sadece bilinen kolonlar yazılır; eskiden req.body olduğu gibi tabloya yazılıyordu
            const post = {}
            PRODUCT_ADD_FIELDS.forEach(f => { if (req.body[f] !== undefined) post[f] = req.body[f] })
            connection.query('INSERT INTO products SET ?', post, function (error, results, fields) {
                if (error) response.setError(error);
                else response.setData(results)
                res.json(response)
            });
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async update(req, res) {
        let response = new ResponseObj()
        try {
            var post = req.body;
            connection.query('UPDATE products SET shortName=?, brand=? WHERE id=?;', [post.shortName, post.brand, req.params.id], function (error, results, fields) {
                if (error) response.setError(error);
                else response.setData(post)
                res.json(response)
            });
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }


    static async getById(req, res) {
        let response = new ResponseObj()
        try {
            connection.query('SELECT * FROM products WHERE id=?', [req.params.id], (err, result) => {
                if (err) response.setError(err)
                else response.setData(result[0])
                res.json(response)
            })
        } catch (error) {
            console.log(error);
            response.setError(error)
            res.json(response)
        }
    }

    static async imgUpload(req, res) {
        const response = new ResponseObj()
        let uploadPath = null
        try {
            if (!req.files || !req.files.img) {
                throw new UserError('Lütfen görsel seçiniz')
            }
            const imgFile = req.files.img
            // /public altına yazıldığı için sadece görsel uzantılarına izin ver (ör. .html yüklenip sunulmasın)
            const ext = String(imgFile.name.split('.').pop() || '').toLowerCase()
            if (!ALLOWED_IMG_EXT.includes(ext) || !/^image\//.test(imgFile.mimetype || '')) {
                throw new UserError('Sadece görsel dosyası yükleyebilirsiniz (jpg, png, webp, gif)')
            }

            // Önce ürün var mı bak, yoksa diske dosya yazıp sahipsiz bırakma
            const [rows] = await db.query('SELECT images FROM products WHERE id = ?', [req.params.id])
            if (rows.length === 0) {
                throw new UserError('Ürün bulunamadı')
            }
            const images = JSON.parse(rows[0].images || '[]')

            const fileName = req.params.id + Date.now() + '.' + ext
            uploadPath = path.join(PRODUCT_IMG_DIR, fileName)

            await imgFile.mv(uploadPath)

            const imgInfo = { width: req.body.width, height: req.body.height, img: fileName }
            images.push(imgInfo)

            // Eskiden hata durumunda yanlış değişken (error yerine err2) verildiği için hata mesajı boş dönüyordu
            await db.query('UPDATE products SET images = ? WHERE id = ?', [JSON.stringify(images), req.params.id])
            response.setData(imgInfo)
        } catch (error) {
            // DB'ye yazılamadıysa diskte sahipsiz dosya bırakma
            if (uploadPath) fs.rmSync(uploadPath, { force: true })
            fail(response, error)
        }
        res.json(response)
    }

    static async removeImage(req, res) {
        const response = new ResponseObj()
        try {
            const [rows] = await db.query('SELECT images FROM products WHERE id = ?', [req.params.pid])
            if (rows.length === 0) {
                throw new UserError('Ürün bulunamadı')
            }
            const images = JSON.parse(rows[0].images || '[]')
            const index = images.findIndex(({ img }) => img === req.body.src)

            if (index >= 0) {
                images.splice(index, 1)
                // Önce DB'yi güncelle: dosya silinemezse sahipsiz dosya kalır ama kırık görsel linki kalmaz
                await db.query('UPDATE products SET images = ? WHERE id = ?', [JSON.stringify(images), req.params.pid])
                // Eskiden unlinkSync dosya yoksa callback içinde fırlatıp süreci çökertiyordu
                fs.rmSync(path.join(PRODUCT_IMG_DIR, path.basename(req.body.src)), { force: true })
            }
            response.setData([])
        } catch (error) {
            fail(response, error)
        }
        res.json(response)
    }

    static async insertSayim(req, res) {
        const response = new ResponseObj()
        try {
            const { product, location, purchaseItemId, stockCount } = req.body;
            // Eskiden product eksikse callback içinde TypeError fırlatıp süreci çökertiyordu
            if (!product || product.id == null || !purchaseItemId) {
                throw new UserError('Eksik sayım bilgisi')
            }

            const [existing] = await db.query('SELECT COUNT(*) AS cnt FROM sayim2025 WHERE purchaseitemid = ?', [purchaseItemId])
            if (existing[0].cnt > 0) {
                throw new UserError('Bu ürün için sayım zaten yapılmış.')
            }

            const [result] = await db.query(
                'INSERT INTO sayim2025 (productname, productid, shortname, brand, stockcount, location, purchaseitemid) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [product.name, product.id, '', '', stockCount, location, purchaseItemId]
            )
            response.setData(result)
        } catch (error) {
            fail(response, error)
        }
        res.json(response)
    }

    static async SayimComplete(req, res) {
        // ! 1. Versiyonla ilgili olarak alınan notlar aşağıdadır.
        // ! Sevke hazır ve Satış kısmındaki ürünler DGR1-DGR2 olarak işaretlenmişti ve kontrolsüz şekilde sayıma eklenmişti. Bu durum mükerrer kayıt ve bazı metrajların fazla çıkmasına sebep oldu. Öneri şudur satış ve hazır kısmındaki verileri ekledikten sonra kontrol edilecek ve mükerrer olanlar yada metrajı fazla çıkanlar elenecek.
        // ! Bir diğer husus manuel kimlik yazılıp sayım yapılan alanda gerekli grupid ve unit kontrolleri yapılacak ve eklemeden önce ürünün ismi ve metrajı personele gösterilip onay alınacak.

        // Düzeltmeler: eskiden forEach(async) yüzünden cevap kayıtlar bitmeden dönüyor, hatalar
        // yutuluyor ve bir kayıt patlarsa diğerleri yazılmış kalıyordu. Şimdi tüm satırlar tek bir
        // INSERT ile yazılıyor (hepsi ya da hiçbiri) ve cevap yazma bittikten sonra dönüyor.
        const response = new ResponseObj();
        try {
            const items = req.body;
            if (!Array.isArray(items)) {
                throw new UserError('Geçersiz veri: liste bekleniyordu')
            }

            // Hangi kayıtların ekleneceğine karar veren kural eskisiyle aynı
            const rows = []
            let skipped = 0
            items.forEach((item, index) => {
                const pi = item && item.purchaseItem
                const p = pi && pi.product
                if (!p) {
                    throw new UserError(`${index + 1}. kayıtta ürün bilgisi eksik`)
                }
                if (p.groupUnit == 'meter' && p.groupId != 914 && p.groupId != 922) {
                    rows.push([p.name, p.id, item.saleCount, 'DGR' + item.status, pi.purchaseItemId])
                } else {
                    skipped++
                }
            })

            // Mükerrer kayıt uyarısı (not 1'deki sorun). Davranışı değiştirmiyoruz, kayıtlar eskisi gibi
            // eklenir; çünkü aynı parçanın hem hazır hem satılan kısmı meşru olarak iki satır olabilir.
            // Sadece hangilerinin tekrar ettiğini cevapta bildiriyoruz.
            let duplicates = []
            if (rows.length > 0) {
                const ids = [...new Set(rows.map(r => r[4]))]
                const [existing] = await db.query('SELECT DISTINCT purchaseitemid FROM sayim2025 WHERE purchaseitemid IN (?)', [ids])
                const inDb = new Set(existing.map(e => String(e.purchaseitemid)))
                const seen = new Set()
                const dup = new Set()
                rows.forEach(r => {
                    const id = String(r[4])
                    if (inDb.has(id) || seen.has(id)) dup.add(id)
                    seen.add(id)
                })
                duplicates = [...dup]

                await db.query(
                    'INSERT INTO sayim2025 (productname, productid, stockcount, location, purchaseitemid) VALUES ?',
                    [rows]
                )
            }

            response.setData({
                message: 'Sayım tamamlandı ve veritabanına işlendi.',
                inserted: rows.length,
                skipped,
                duplicates
            })
        } catch (error) {
            fail(response, error)
        }
        res.json(response);
    }
}

module.exports = Product
