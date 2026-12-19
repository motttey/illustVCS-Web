# illustVCS
イラストバージョン管理のWebアプリケーション版設置予定

> version control system for drawing

## Build Setup

```bash
# install dependencies
$ npm install

# serve with hot reload at localhost:3000
$ npm run dev

# build for production and launch server
$ npm run build
$ npm run start

# generate static project
$ npm run generate
```

For detailed explanation on how things work, check out [Nuxt.js docs](https://nuxtjs.org).

## GitHub Pages

初回はリポジトリの Settings → Pages → Build and deployment → Source で
「GitHub Actions」を選択します。

`master` への push で静的サイトを生成し、`.output/public` を公開します。
Actions → Deploy to GitHub Pages → Run workflow から手動でも実行できます。
公開パスは GitHub Pages の設定から取得します。

プロジェクトサイト用のビルドをローカルで確認するには、次のコマンドを実行します。

```bash
NUXT_APP_BASE_URL=/illustVCS-Web/ npm run generate
```
