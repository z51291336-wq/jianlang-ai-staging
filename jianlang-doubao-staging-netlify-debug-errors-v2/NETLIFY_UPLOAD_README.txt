简朗家具 AI 试摆 - Netlify 上传包说明

这个压缩包是 Next.js 项目源码包，适合：
1. 上传到 GitHub，然后在 Netlify 选择 Import from Git 部署
2. 或解压后用 Netlify CLI / Netlify 项目构建部署

注意：
Netlify 的纯拖拽上传更适合已经构建好的静态文件夹。
本项目是 Next.js 应用，需要 Netlify 执行 npm run build，因此推荐 GitHub 连接部署。

Netlify 构建配置：
Build command: npm run build
Publish directory: .next
Node version: 20

环境变量：
VOLCENGINE_API_KEY=你的火山方舟 API Key
VOLCENGINE_IMAGE_MODEL=你的豆包图片模型 ID
VOLCENGINE_IMAGE_ENDPOINT=https://ark.cn-beijing.volces.com/api/v3/images/generations
VOLCENGINE_IMAGE_SIZE=1024x1024
VOLCENGINE_IMAGE_FIELD=image

说明：
当前版本不连接数据库。上传的客厅图和家具图会发送到服务端接口用于 AI 精修。
未配置 VOLCENGINE_API_KEY 时，仍可下载定位草图，但不能生成 AI 效果图。
VOLCENGINE_IMAGE_MODEL 请以火山方舟控制台实际模型 ID 为准。

部署后页面：
/
