# ParaPusula

Canlı: https://para-pusula.netlify.app

Dolar, Euro, gram altın, Bitcoin ve TL faizin TL bazında getirisini, TÜİK TÜFE ve ENAG (sokak) enflasyonuyla karşılaştıran tek sayfalık uygulama. Telefonda ana ekrana eklenebilir (PWA).

- `index.html` — uygulama (kütüphane yok)
- `data.json` — günlük kurlar (Mart 2024'ten), aylık TÜFE/ENAG, TCMB politika faizi
- `update.py` — yeni günlük kurları data.json'a ekler; GitHub Actions ayda bir çalıştırır (Netlify kredisi için az yayın)
- Sayfa açılınca: data.json'dan sonraki eksik günler jsDelivr'dan, Bitcoin ve altının anlık değeri Binance'ten çekilir. Bu istekler Netlify'a yük bindirmez.

## Aylık bakım
Her ayın 3'ünde TÜİK ve ENAG açıklayınca `data.json` içindeki `tufe` ve `enag` alanlarına `"YYYY-MM": aylık%` eklenir. PPK kararı sonrası `policy` listesine `["yürürlük tarihi", oran]` eklenir.

Kaynaklar: döviz/altın/BTC — @fawazahmed0/currency-api (npm), Binance; TÜFE — TÜİK; E-TÜFE — ENAG; faiz — TCMB. Yatırım tavsiyesi değildir.
