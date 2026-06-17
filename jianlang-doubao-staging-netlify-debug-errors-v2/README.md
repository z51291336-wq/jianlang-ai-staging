# 简朗家具 AI 试摆

内部销售使用的单页工具：上传客户客厅照片，上传最多 3 件家具图片，先手动拖到大概位置，再由 AI 精修成真实融合效果图。

## 功能

- 上传 / 拖拽 / 粘贴客厅照片
- 上传 / 拖拽 / 粘贴家具图片，最多 3 件
- 手动拖动家具位置
- 放大 / 缩小 / 左转 / 右转 / 删除
- 生成定位草图
- AI 精修透视、光影、阴影和融合
- 查看定位草图 / AI 效果图
- 下载图片

## AI 精修策略

接口会同时发送：

- 原始客厅照片
- 手动摆好的定位草图
- 上传的家具原图
- 家具位置、大小、角度数据

AI 指令会要求保留原客厅墙面、地面、窗户、结构和采光，并尽量保持上传家具的外观、颜色、材质和比例。

## 本地运行

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

`.env.local`：

```text
VOLCENGINE_API_KEY=your-volcengine-ark-api-key
VOLCENGINE_IMAGE_MODEL=doubao-seedream-4-0
VOLCENGINE_IMAGE_ENDPOINT=https://ark.cn-beijing.volces.com/api/v3/images/generations
VOLCENGINE_IMAGE_SIZE=1024x1024
VOLCENGINE_IMAGE_FIELD=image
```

打开：

```text
http://localhost:3000
```

没有 `VOLCENGINE_API_KEY` 时，仍可上传、摆放和下载定位草图，但不能 AI 精修。

## Netlify 部署

构建配置：

```text
Build command: npm run build
Publish directory: .next
Node version: 20
```

环境变量：

```text
VOLCENGINE_API_KEY=your-volcengine-ark-api-key
VOLCENGINE_IMAGE_MODEL=doubao-seedream-4-0
VOLCENGINE_IMAGE_ENDPOINT=https://ark.cn-beijing.volces.com/api/v3/images/generations
VOLCENGINE_IMAGE_SIZE=1024x1024
VOLCENGINE_IMAGE_FIELD=image
```

`VOLCENGINE_IMAGE_MODEL` 请以火山方舟控制台中实际开通的豆包图片模型 ID 为准。  
如果接口文档要求图片输入字段不是 `image`，可把 `VOLCENGINE_IMAGE_FIELD` 改成对应字段名。
