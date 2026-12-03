class ResponseObj {
    constructor() {
        this.success = false
    }

    setError(error) {
        console.error(error)
        this.success = false
        this.message = "İşlem başarısız daha sonra tekrar deneyin"
        // Ham hata nesnesi (SQL, tablo/kolon adları) istemciye gönderilmez, sadece loglanır
        this.error = typeof error === 'string' ? error : this.message
    }

    setData(data) {
        this.success = true
        this.data = data
    }
}

module.exports = ResponseObj