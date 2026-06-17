import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.VOLCENGINE_API_KEY;
    const endpoint =
      process.env.VOLCENGINE_IMAGE_ENDPOINT || "https://ark.cn-beijing.volces.com/api/v3/images/generations";
    const model = process.env.VOLCENGINE_IMAGE_MODEL || "doubao-seedream-4-0";
    const imageField = process.env.VOLCENGINE_IMAGE_FIELD || "image";
    const imageSize = process.env.VOLCENGINE_IMAGE_SIZE || "1024x1024";

    if (!apiKey) {
      return NextResponse.json(
        {
          message: "未配置 VOLCENGINE_API_KEY。当前只能下载定位草图，配置后可使用豆包 AI 精修。"
        },
        { status: 501 }
      );
    }

    const form = await request.formData();
    const room = form.get("room");
    const sketch = form.get("sketch");
    const layout = String(form.get("layout") || "[]");
    const furniture = form.getAll("furniture").filter((item): item is File => item instanceof File).slice(0, 3);

    if (!(room instanceof File) || !(sketch instanceof File)) {
      return NextResponse.json({ message: "请上传客厅照片并完成定位草图。" }, { status: 400 });
    }

    if (!furniture.length) {
      return NextResponse.json({ message: "请至少上传一件家具图片。" }, { status: 400 });
    }

    const prompt = [
      "为家居门店生成一张真实摄影风格的家具试摆效果图。",
      "",
      "输入图片说明：",
      "1. 第一张是客户原始客厅照片，必须尽量保持原样。",
      "2. 第二张是销售手动摆好的定位草图，表示家具的大致位置、大小和方向。",
      "3. 后续图片是家具参考图，最多三件，必须尽量保持家具原始外观。",
      "",
      "任务：",
      "把上传的家具自然摆入原始客厅中，参考定位草图的位置和比例，但最终效果不能像贴纸。",
      "根据客厅透视自动调整家具角度、接触阴影、环境阴影、光照方向、色温和遮挡关系。",
      "尽量保持家具参考图的形状、颜色、材质、比例、扶手、脚、纹理和轮廓。",
      "",
      "严格限制：",
      "不要重新设计房间。",
      "不要改变墙面、地面、窗户、门、天花板、灯具、阳台、相机角度或房间结构。",
      "不要添加文字、logo、水印、人物、宠物、额外房间或价格标签。",
      "不要凭空增加其他家具，除非是为了真实融合所需的极少量软装细节。",
      "输出必须像真实照片，不要像 3D 渲染、拼贴图或贴纸叠加。",
      "",
      `家具数量：${furniture.length}。`,
      `定位数据：${layout}。`
    ].join("\n");

    const imageInputs = await Promise.all([room, sketch, ...furniture].map(fileToDataUrl));

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        prompt,
        [imageField]: imageInputs,
        response_format: "b64_json",
        size: imageSize,
        watermark: false
      })
    });

    const rawText = await response.text();
    const data = parseProviderResponse(rawText);

    if (!response.ok) {
      return NextResponse.json(
        {
          message: buildProviderErrorMessage(data, rawText, response.status)
        },
        { status: response.status }
      );
    }

    const imageUrl = extractImageUrl(data);

    if (!imageUrl) {
      return NextResponse.json(
        { message: `豆包 AI 已返回结果，但没有可用图片。返回内容：${safePreview(rawText)}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ imageUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "未知错误";
    return NextResponse.json({ message: `服务器处理失败：${message}` }, { status: 500 });
  }
}

async function fileToDataUrl(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  return `data:${file.type || "image/png"};base64,${buffer.toString("base64")}`;
}

function extractImageUrl(data: unknown) {
  const value = data as {
    data?: Array<{ b64_json?: string; url?: string; image_url?: string; content?: string }>;
    images?: Array<string | { b64_json?: string; url?: string; image_url?: string }>;
    image?: string;
    url?: string;
    b64_json?: string;
  };

  const firstData = value.data?.[0];
  const firstImage = value.images?.[0];

  if (firstData?.b64_json) return `data:image/png;base64,${firstData.b64_json}`;
  if (firstData?.url) return firstData.url;
  if (firstData?.image_url) return firstData.image_url;
  if (firstData?.content?.startsWith("http")) return firstData.content;
  if (firstData?.content) return `data:image/png;base64,${firstData.content}`;

  if (typeof firstImage === "string") {
    return firstImage.startsWith("http") || firstImage.startsWith("data:")
      ? firstImage
      : `data:image/png;base64,${firstImage}`;
  }
  if (firstImage?.b64_json) return `data:image/png;base64,${firstImage.b64_json}`;
  if (firstImage?.url) return firstImage.url;
  if (firstImage?.image_url) return firstImage.image_url;

  if (value.b64_json) return `data:image/png;base64,${value.b64_json}`;
  if (value.url) return value.url;
  if (value.image) return value.image.startsWith("http") || value.image.startsWith("data:") ? value.image : `data:image/png;base64,${value.image}`;

  return "";
}

function parseProviderResponse(rawText: string) {
  try {
    return JSON.parse(rawText);
  } catch {
    return {};
  }
}

function buildProviderErrorMessage(data: unknown, rawText: string, status: number) {
  const value = data as {
    error?: { message?: string; code?: string };
    message?: string;
    code?: string;
  };
  const detail = value?.error?.message || value?.message || safePreview(rawText);
  const code = value?.error?.code || value?.code;
  return `豆包接口返回失败（${status}${code ? ` / ${code}` : ""}）：${detail || "没有返回详细错误"}`;
}

function safePreview(text: string) {
  return text.replace(/\s+/g, " ").trim().slice(0, 500);
}
