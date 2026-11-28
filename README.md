# Getiri Karnesi

Dolar, Euro, gram altın, Bitcoin ve TL faizin TL bazında getirisini, TÜİK TÜFE ve ENAG (sokak) enflasyonuyla karşılaştıran tek sayfalık uygulama. Telefonda ana ekrana eklenebilir (PWA).

- `index.html` — uygulama (kütüphane yok)
- `data.json` — günlük kurlar (Mart 2024'ten), aylık TÜFE/ENAG, TCMB politika faizi
- `update.py` — yeni günlük kurları ekler; GitHub Actions her gece çalıştırır
- Gün içi: sayfa açılınca Bitcoin ve altın Binance'ten canlı çekilir

## Aylık bakım
Her ayın 3'ünde TÜİK ve ENAG açıklayınca `data.json` içindeki `tufe` ve `enag` alanlarına `"YYYY-MM": aylık%` eklenir. PPK kararı sonrası `policy` listesine `["yürürlük tarihi", oran]` eklenir.

Kaynaklar: döviz/altın/BTC — @fawazahmed0/currency-api (npm), Binance; TÜFE — TÜİK; E-TÜFE — ENAG; faiz — TCMB. Yatırım tavsiyesi değildir.
