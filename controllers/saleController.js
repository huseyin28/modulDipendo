let connection = require('./DBManager')
let ResponseObj = require('./ResponseObj')
const path = require('path')
const fs = require('fs')
const sharp = require('sharp')

// Callback tabanlı havuzu Promise arayüzüne çevirir (DBManager.js'e dokunmaya gerek yok)
const db = connection.promise()

const SALES_DIR = path.join(__dirname, '..', 'public', 'images', 'sales')
const TEMP_DIR = path.join(SALES_DIR, 'temp')

// public/images/sales/ klasörü .gitignore'a eklenirse temiz klonda bu klasörler olmaz.
// Yoksa file.mv() sessizce hata verirdi, o yüzden açılışta oluşturuyoruz.
fs.mkdirSync(TEMP_DIR, { recursive: true })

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

function removeFileQuietly(filePath) {
    try {
        fs.rmSync(filePath, { force: true })
    } catch (e) {
        console.error('Dosya silinemedi:', filePath, e.message)
    }
}

module.exports.getById = async (req, res) => {
    const response = new ResponseObj()
    try {
        const [rows] = await db.query('SELECT * FROM sales WHERE saleId = ?', [req.params.id])
        if (rows.length > 0) {
            response.setData(rows[0])
        } else {
            const sale = {
                saleId: req.params.id,
                preparers: '[]',
                statu: 1,
                images: '[]',
                shipmentControl: '{}'
            }
            // Eskiden bu INSERT'in sonucu beklenmiyordu, hata olsa bile başarılı dönüyordu
            await db.query(
                'INSERT INTO sales (saleId, preparers, statu, images, shipmentControl) VALUES (?,?,?,?,?)',
                [sale.saleId, sale.preparers, sale.statu, sale.images, sale.shipmentControl]
            )
            response.setData(sale)
        }
    } catch (error) {
        fail(response, error)
    }
    res.json(response)
}

module.exports.imgUpload = async (req, res) => {
    const response = new ResponseObj()
    const createdFiles = [] // hata olursa geri silmek için
    try {
        const { preparers, saleId } = req.body

        // saleId dosya adına giriyor, sadece rakam kabul et (ör. "../" ile yol kaçırmayı da engeller)
        if (!/^\d+$/.test(String(saleId || ''))) {
            throw new UserError('Geçersiz satış numarası')
        }

        // Tek dosya gelirse nesne, çok dosya gelirse dizi olur; ikisini de diziye çevir
        const files = [].concat((req.files && req.files.images) || [])

        const stamp = Date.now()
        const filenameList = []
        for (let i = 0; i < files.length; i++) {
            // Çıktı her zaman JPEG olduğu için uzantı da her zaman .jpg
            // (eski kodda uzantıdan önce nokta eksikti ve orijinal uzantı korunuyordu)
            const filename = `${saleId}-${stamp}-${i}.jpg`
            await processSaleImg(files[i], filename) // bitmeden bir sonrakine geçme
            createdFiles.push(filename)
            filenameList.push(filename)
        }

        await saveDB(saleId, filenameList, preparers)
        response.setData('OK')
    } catch (error) {
        // DB'ye yazılamadıysa diskte sahipsiz dosya bırakma
        createdFiles.forEach(f => removeFileQuietly(path.join(SALES_DIR, f)))
        fail(response, error)
    }
    res.json(response)
}

module.exports.getSevkList = async (req, res) => {
    const response = new ResponseObj()
    try {
        const [rows] = await db.query(
            'SELECT * FROM sales WHERE deleveryDate = ? AND statu=3 ORDER BY saleId DESC',
            [req.params.dt]
        )
        response.setData(rows)
    } catch (error) {
        fail(response, error)
    }
    res.json(response)
}

module.exports.setDeliveryTime = async (req, res) => {
    const response = new ResponseObj()
    try {
        const { saleId, deliveryTime, statu } = req.body

        // Eski davranış korunuyor: teslim tarihi +1 gün, saat 00:00.
        // Tarih yoksa/geçersizse eskiden "Invalid Date" NULL olarak yazılıyordu; artık açıkça NULL.
        let d = deliveryTime ? new Date(deliveryTime) : null
        if (d && isNaN(d.getTime())) d = null
        if (d) {
            d.setDate(d.getDate() + 1)
            d.setHours(0, 0, 0, 0)
        }

        const [rows] = await db.query('SELECT saleId FROM sales WHERE saleId = ?', [saleId])
        if (rows.length === 0) {
            // Eskiden kayıt yoksa hiçbir şey yazılmadan boş "başarısız" dönüyordu
            throw new UserError('Satış kaydı bulunamadı')
        }

        // Eskiden bu UPDATE'in sonucu beklenmiyordu, hata sessizce yutuluyordu
        await db.query('UPDATE sales SET deleveryDate = ?, statu = ? WHERE saleId = ?', [d, statu, saleId])
        response.setData('OK')
    } catch (error) {
        fail(response, error)
    }
    res.json(response)
}

// Görseli geçici klasöre alır, küçültür, JPEG olarak kaydeder. Bitene kadar bekletir.
async function processSaleImg(file, filename) {
    const tempPath = path.join(TEMP_DIR, filename)
    const finalPath = path.join(SALES_DIR, filename)

    await file.mv(tempPath)
    try {
        await sharp(tempPath)
            .rotate() // telefon fotoğraflarındaki EXIF yönünü uygula (sharp metadata'yı atar, yoksa yan dönebilir)
            .resize(1000)
            .jpeg({ quality: 70 })
            .toFile(finalPath)
    } catch (e) {
        console.error('Görsel işlenemedi:', file.name, e)
        removeFileQuietly(finalPath)
        throw new UserError(`"${file.name}" geçerli bir görsel değil veya işlenemedi`)
    } finally {
        removeFileQuietly(tempPath)
    }
}

async function saveDB(saleId, newImages, preparers) {
    const [rows] = await db.query('SELECT images FROM sales WHERE saleId = ?', [saleId])
    if (rows.length === 0) {
        // Eskiden kayıt yoksa sessizce hiçbir şey yazılmıyor, yine de "OK" dönüyordu
        throw new UserError('Satış kaydı bulunamadı, sayfayı yenileyip tekrar deneyin')
    }
    const oldImages = JSON.parse(rows[0].images || '[]')
    await db.query(
        'UPDATE sales SET preparers = ?, images = ? WHERE saleId = ?',
        [preparers ?? '[]', JSON.stringify(oldImages.concat(newImages)), saleId]
    )
}
