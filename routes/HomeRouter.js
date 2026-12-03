const express = require('express')
const router = express.Router()

// URL'deki id'ler sayfaya <script> içinde yazılıyor. Sadece rakam kabul et,
// aksi halde /purchaseItem/detay/1;alert(1) gibi bir adresle sayfaya kod enjekte edilebiliyordu (XSS).
function onlyDigits(req, res, next, value) {
    if (/^\d+$/.test(value)) return next()
    res.status(404).send('Geçersiz adres')
}
router.param('id', onlyDigits)
router.param('saleId', onlyDigits)
const fs = require('fs');
const path = require('path');

router.get('/', (req, res) => {
    res.render('index', {
        title: 'Satış',
        scripts: `<script src="/public/scripts/index.js?nocache=${Math.random()}"></script>`
    })
})

router.get('/login', (req, res) => {
    res.render('login', {
        layout: false
    })
})

router.get('/persons', (req, res) => {
    res.render('persons', {
        title: 'Personeller',
        scripts: `<script src="/public/scripts/persons.js?nocache=${Math.random()}"></script>`
    })
})

router.get('/joblist', (req, res) => {
    res.render('joblist/joblist', {
        title: 'İş Listesi',
        scripts: `<script src="/public/scripts/joblist.js?nocache=${Math.random()}"></script><script src="https://cdn.jsdelivr.net/npm/sortablejs@1.15.6/Sortable.min.js"></script>`
    })
})

router.get('/qrcodescan', (req, res) => {
    res.render('qrcodescan', {
        title: 'QR Code Tarat',
        scripts: `<script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"></script><script src="/public/scripts/qrcodescan.js?nocache=${Math.random()}"></script>`
    })
})

router.get('/sale/detail/:saleId', (req, res) => {
    res.render('sale/detail', {
        title: 'Sipariş Detay',
        scripts: `<script>const saleId = "${req.params.saleId}";</script>
        <script src="/public/scripts/sale/detail.js?nocache=${Math.random()}"></script>`
    })
})

router.get('/formPrint/:id', (req, res) => {
    res.render('formPrint', {
        layout: false,
        scripts: `<script src="/public/scripts/formPrint.js?nocache=${Math.random()}"></script>`,
        saleId: `<script>const saleId = ${req.params.id}; </script>`
    })
})

router.get('/printQRCode', (req, res) => {
    res.render('printQRCode', {
        layout: false,
    })
})

router.get('/purchaseItem/detay/:id', (req, res) => {
    res.render('purchaseItem', {
        title: 'Ürün Detayı',
        scripts: `<script>const purchaseItemId = ${req.params.id}; </script><script src="/public/scripts/purchaseItem.js?nocache=${Math.random()}"></script>`,
    })
})

router.get('/girisBekleyen', (req, res) => {
    res.render('girisBekleyen', {
        title: 'Depo Giriş Bekleyenler',
        scripts: `<script src="/public/scripts/girisBekleyen.js?nocache=${Math.random()}"></script>`,
    })
})

router.get('/productImages', (req, res) => {
    res.render('productImages', {
        title: 'Ürün Görselleri',
        scripts: `<script src="/public/scripts/productImages.js?nocache=${Math.random()}"></script>`,
    })
})

router.get('/sayim', (req, res) => {
    res.render('sayim', {
        title: '2025 Sayım',
        scripts: `<script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"></script><script src="/public/scripts/sayim.js?nocache=${Math.random()}"></script>`,
    })
})


router.get('/sbf', (req, res) => {
    res.render('sbf', {
        title: "Sevkiyat Bildirim Formu",
        scripts: `<script src="/public/scripts/sbf.js?nocache=${Math.random()}"></script>`
    })
})

router.get('/sbf2', (req, res) => {
    res.render('sbf2', {
        title: "Sevkiyat Bildirim Formu2",
        scripts: `<script src="/public/scripts/sbf2.js?nocache=${Math.random()}"></script>`
    })
})

router.get('/createQRCode', (req, res) => {
    res.render('createQRCode', {
        title: "QR Code Üret",
        scripts: `<script src="/public/qrcode/qrcode.min.js"></script><script src="/public/scripts/createQRCode.js?nocache=${Math.random()}"></script>`
    })
})

router.get('/product/detail/:id', (req, res) => {
    res.render('productDetail', {
        title: "Ürün Detayı",
        scripts: `<script>let productId = ${req.params.id}</script><script type="module"  src="/public/scripts/productDetail.js?nocache=${Math.random()}"></script>`
    })
})

module.exports = router