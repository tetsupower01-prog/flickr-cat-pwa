# Flickr Photo PWA

Flickr Public Feed APIで任意のキーワードを検索し、結果からランダムに1枚表示するPWAです。

- 表示済み画像の連続重複を防止
- 10秒・20秒・30秒の自動更新
- `object-fit: cover` による画像表示

## 起動方法

Service Workerを利用するため、ローカルHTTPサーバーから開いてください。

```powershell
python -m http.server 8000
```

ブラウザで `http://localhost:8000/flickr-cat-pwa/` を開きます。

公開版: `https://tetsupower01-prog.github.io/flickr-cat-pwa/`

## APIについて

ブラウザだけで動作する静的PWAのため、公開コードへAPIキーを埋め込まずに利用できるFlickr Public Feed APIを使用しています。画像の表示には通信が必要です。
