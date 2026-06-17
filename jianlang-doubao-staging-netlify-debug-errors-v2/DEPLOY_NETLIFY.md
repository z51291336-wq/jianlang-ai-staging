# Netlify 上线部署说明

本项目是 Next.js App Router 单页工具，可直接部署到 Netlify。

## 1. 上传代码到 GitHub

把当前项目目录上传到 GitHub 仓库。

项目根目录需要包含：

- `package.json`
- `next.config.mjs`
- `netlify.toml`
- `app/`
- `components/`

## 2. 在 Netlify 创建站点

Netlify Dashboard 中：

1. Add new site
2. Import an existing project
3. 选择 GitHub 仓库
4. Build settings：

```text
Build command: npm run build
Publish directory: .next
```

## 3. 配置环境变量

Netlify Site settings → Environment variables 添加：

```text
VOLCENGINE_API_KEY=your-volcengine-ark-api-key
VOLCENGINE_IMAGE_MODEL=doubao-seedream-4-0
VOLCENGINE_IMAGE_ENDPOINT=https://ark.cn-beijing.volces.com/api/v3/images/generations
VOLCENGINE_IMAGE_SIZE=1024x1024
VOLCENGINE_IMAGE_FIELD=image
```

## 4. 部署后访问

打开 Netlify 生成的网址即可。

页面只有一个工具：

```text
/
```

## 5. 注意

- 任何知道网址的人都能打开。
- 家具图建议使用透明 PNG 或干净背景图。
- 最多上传 3 件家具，效果更稳定。
- 如果未配置 `VOLCENGINE_API_KEY`，只能下载定位草图，不能 AI 精修。
- `VOLCENGINE_IMAGE_MODEL` 请以火山方舟控制台中实际开通的豆包图片模型 ID 为准。
- 如果接口文档要求图片输入字段不是 `image`，可把 `VOLCENGINE_IMAGE_FIELD` 改成对应字段名，例如 `images`。
- 如果需要控制访问，请后续再加 Netlify Password Protection 或企业内网访问控制。
