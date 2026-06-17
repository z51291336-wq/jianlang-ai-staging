"use client";

import { ChangeEvent, ClipboardEvent, DragEvent, PointerEvent, useMemo, useRef, useState } from "react";
import {
  Download,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
  Upload
} from "lucide-react";

type RoomPhoto = {
  file: File;
  url: string;
  width: number;
  height: number;
};

type FurnitureItem = {
  id: string;
  file: File;
  url: string;
  name: string;
  x: number;
  y: number;
  width: number;
  rotation: number;
};

type ResultTab = "sketch" | "refined";

const MAX_FURNITURE = 3;
const ROOM_MAX_SIZE = 1600;
const FURNITURE_MAX_SIZE = 1000;

export function FurnitureStagingTool() {
  const [room, setRoom] = useState<RoomPhoto | null>(null);
  const [items, setItems] = useState<FurnitureItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [draggingId, setDraggingId] = useState("");
  const [activeTab, setActiveTab] = useState<ResultTab>("sketch");
  const [aiResultUrl, setAiResultUrl] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const selectedItem = useMemo(() => items.find((item) => item.id === selectedId) || null, [items, selectedId]);
  const hasSketch = Boolean(room);

  async function setRoomFromFile(file: File) {
    const compressedFile = await resizeImageFile(file, ROOM_MAX_SIZE, "image/jpeg", 0.86);
    const url = URL.createObjectURL(compressedFile);
    const image = await loadImage(url);
    setRoom({ file: compressedFile, url, width: image.naturalWidth || 1400, height: image.naturalHeight || 900 });
    setItems([]);
    setSelectedId("");
    setAiResultUrl("");
    setActiveTab("sketch");
    setStatus("");
    setError("");
  }

  function handleRoomUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void setRoomFromFile(file);
    event.target.value = "";
  }

  function handleFurnitureUpload(event: ChangeEvent<HTMLInputElement>) {
    void addFurnitureFiles(Array.from(event.target.files || []));
    event.target.value = "";
  }

  async function addFurnitureFiles(files: File[]) {
    const imageFiles = files.filter((file) => file.type.startsWith("image/"));
    if (!imageFiles.length) return;

    const available = MAX_FURNITURE - items.length;
    if (available <= 0) {
      setError(`最多上传 ${MAX_FURNITURE} 件家具。`);
      return;
    }

    const acceptedFiles = imageFiles.slice(0, available);
    const compressedFiles = await Promise.all(
      acceptedFiles.map((file) => resizeImageFile(file, FURNITURE_MAX_SIZE, "image/png", 0.92))
    );
    const newItems = compressedFiles.map((file, index) => ({
      id: `${Date.now()}-${index}`,
      file,
      url: URL.createObjectURL(file),
      name: file.name.replace(/\.[^.]+$/, ""),
      x: 50 + index * 4,
      y: 68,
      width: 28,
      rotation: 0
    }));

    setItems((current) => [...current, ...newItems]);
    setSelectedId(newItems[0]?.id || selectedId);
    setAiResultUrl("");
    setActiveTab("sketch");
    setStatus("");
    setError(imageFiles.length > acceptedFiles.length ? `已添加 ${acceptedFiles.length} 件，最多支持 ${MAX_FURNITURE} 件家具。` : "");
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>, target: "room" | "furniture") {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files || []);
    if (target === "room") {
      const file = files.find((item) => item.type.startsWith("image/"));
      if (file) void setRoomFromFile(file);
      return;
    }
    void addFurnitureFiles(files);
  }

  function handlePaste(event: ClipboardEvent<HTMLElement>) {
    const files = Array.from(event.clipboardData.files || []).filter((file) => file.type.startsWith("image/"));
    if (!files.length) return;

    event.preventDefault();
    if (!room) {
      void setRoomFromFile(files[0]);
      return;
    }

    void addFurnitureFiles(files);
  }

  function updateItem(id: string, patch: Partial<FurnitureItem>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    setAiResultUrl("");
    setActiveTab("sketch");
  }

  function removeSelected() {
    if (!selectedItem) return;
    setItems((current) => current.filter((item) => item.id !== selectedItem.id));
    setSelectedId("");
    setAiResultUrl("");
    setActiveTab("sketch");
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!draggingId || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    updateItem(draggingId, {
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y))
    });
  }

  function endDrag() {
    setDraggingId("");
  }

  async function createSketchFile() {
    if (!room) throw new Error("Missing room photo.");

    const canvas = document.createElement("canvas");
    canvas.width = room.width;
    canvas.height = room.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");

    const roomImage = await loadImage(room.url);
    ctx.drawImage(roomImage, 0, 0, canvas.width, canvas.height);

    for (const item of items) {
      const furnitureImage = await loadImage(item.url);
      const width = (item.width / 100) * canvas.width;
      const height = width * (furnitureImage.naturalHeight / furnitureImage.naturalWidth);
      const x = (item.x / 100) * canvas.width;
      const y = (item.y / 100) * canvas.height;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((item.rotation * Math.PI) / 180);
      ctx.drawImage(furnitureImage, -width / 2, -height / 2, width, height);
      ctx.restore();
    }

    return dataUrlToFile(canvas.toDataURL("image/jpeg", 0.86), "jianlang-placement-sketch.jpg");
  }

  async function refineWithAI() {
    if (!room) {
      setError("请先上传客厅照片。");
      return;
    }
    if (!items.length) {
      setError("请至少上传一件家具图片。");
      return;
    }

    setIsGenerating(true);
    setError("");
    setStatus("正在 AI 精修，通常需要 20-60 秒。请保持页面打开。");

    try {
      setStatus("正在压缩图片并生成定位草图...");
      const sketchFile = await createSketchFile();
      const formData = new FormData();
      formData.append("room", room.file);
      formData.append("sketch", sketchFile);
      formData.append(
        "layout",
        JSON.stringify(
          items.map((item, index) => ({
            index: index + 1,
            name: item.name,
            x: item.x,
            y: item.y,
            width: item.width,
            rotation: item.rotation
          }))
        )
      );
      items.forEach((item) => formData.append("furniture", item.file));

      const uploadSizeMb = estimateFormDataSize([room.file, sketchFile, ...items.map((item) => item.file)]);
      setStatus(`正在 AI 精修，上传图片约 ${uploadSizeMb.toFixed(1)}MB，通常需要 20-60 秒。请保持页面打开。`);

      const response = await fetch("/api/refine-staging", {
        method: "POST",
        body: formData
      });
      const data = await response.json();

      if (!response.ok || !data.imageUrl) {
        throw new Error(data.message || "AI 精修失败，请稍后重试。");
      }

      setAiResultUrl(data.imageUrl);
      setActiveTab("refined");
      setStatus("AI 效果图已生成。可以下载或重新生成。");
    } catch (err) {
      const message = err instanceof Error ? err.message : "AI 精修失败，请稍后重试。";
      setError(
        message === "Failed to fetch"
          ? "请求没有成功发送或响应中断。通常是图片过大、网络不稳定或 Netlify 函数异常。请换更小的照片，或先只上传 1 件家具再试。"
          : message
      );
      setActiveTab("sketch");
    } finally {
      setIsGenerating(false);
    }
  }

  async function downloadImage() {
    if (activeTab === "refined" && aiResultUrl) {
      const link = document.createElement("a");
      link.href = aiResultUrl;
      link.download = `jianlang-ai-staging-${new Date().toISOString().slice(0, 10)}.png`;
      link.click();
      return;
    }

    if (!room) return;
    const sketch = await createSketchFile();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(sketch);
    link.download = `jianlang-placement-sketch-${new Date().toISOString().slice(0, 10)}.png`;
    link.click();
  }

  return (
    <main className="staging-page" onPaste={handlePaste}>
      <section className="staging-hero compact">
        <div className="staging-container">
          <span className="staging-eyebrow">简朗家具 AI 试摆</span>
          <h1>先把家具拖到大概位置，再由 AI 生成真实融合效果。</h1>
          <p>支持点击、拖拽、复制粘贴上传。最多 3 件家具，AI 会尽量保持原家具外观，并自动处理透视、光影和阴影。</p>
        </div>
      </section>

      <section className="staging-container manual-workspace">
        <div className="staging-panel control-panel">
          <div className="staging-step">1. 上传客厅照片</div>
          <label
            className={`upload-box room-upload ${room ? "has-photo" : ""}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDrop(event, "room")}
          >
            {room ? (
              <img src={room.url} alt="客户客厅照片" />
            ) : (
              <span>
                <ImagePlus size={34} />
                上传 / 拖入 / 粘贴客厅照片
                <small>建议使用横图，画面尽量完整</small>
              </span>
            )}
            <input type="file" accept="image/*" onChange={handleRoomUpload} />
          </label>

          <div className="staging-step">2. 上传家具图片，最多 3 件</div>
          <label
            className="secondary-upload"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDrop(event, "furniture")}
          >
            <Upload size={18} />
            上传 / 拖入 / 粘贴家具
            <input type="file" accept="image/png,image/*" multiple onChange={handleFurnitureUpload} />
          </label>

          <div className="staging-step">3. 调整选中的家具</div>
          <div className="simple-controls">
            <button disabled={!selectedItem} onClick={() => selectedItem && updateItem(selectedItem.id, { width: Math.max(5, selectedItem.width - 3) })}>
              <Minus size={18} />
              缩小
            </button>
            <button disabled={!selectedItem} onClick={() => selectedItem && updateItem(selectedItem.id, { width: Math.min(95, selectedItem.width + 3) })}>
              <Plus size={18} />
              放大
            </button>
            <button disabled={!selectedItem} onClick={() => selectedItem && updateItem(selectedItem.id, { rotation: selectedItem.rotation - 5 })}>
              <RotateCcw size={18} />
              左转
            </button>
            <button disabled={!selectedItem} onClick={() => selectedItem && updateItem(selectedItem.id, { rotation: selectedItem.rotation + 5 })}>
              <RotateCw size={18} />
              右转
            </button>
          </div>

          <button className="remove-button" disabled={!selectedItem} onClick={removeSelected}>
            <Trash2 size={18} />
            删除选中家具
          </button>

          <div className="furniture-list">
            {items.length ? (
              items.map((item) => (
                <button
                  key={item.id}
                  className={item.id === selectedId ? "active" : ""}
                  onClick={() => setSelectedId(item.id)}
                  type="button"
                >
                  <img src={item.url} alt={item.name} />
                  <span>{item.name}</span>
                </button>
              ))
            ) : (
              <div className="mini-empty">还没有家具。透明 PNG 效果最好。</div>
            )}
          </div>

          <button className="generate-button refine-button" onClick={refineWithAI} disabled={isGenerating || !room || !items.length}>
            {isGenerating ? <Loader2 className="spin" size={18} /> : <Sparkles size={18} />}
            {isGenerating ? "AI 精修中..." : "AI 精修试摆图"}
          </button>
        </div>

        <div className="staging-panel result-panel manual-result">
          <div className="result-head">
            <div>
              <div className="staging-step">4. 查看效果图</div>
              <h2>试摆效果图</h2>
            </div>
            <button className="download-button" onClick={downloadImage} disabled={!hasSketch && !aiResultUrl}>
              <Download size={18} />
              下载图片
            </button>
          </div>

          <div className="result-tabs">
            <button className={activeTab === "sketch" ? "active" : ""} onClick={() => setActiveTab("sketch")}>
              定位草图
            </button>
            <button className={activeTab === "refined" ? "active" : ""} onClick={() => setActiveTab("refined")} disabled={!aiResultUrl}>
              AI 效果图
            </button>
          </div>

          {activeTab === "refined" && aiResultUrl ? (
            <div className="ai-result-frame">
              <img src={aiResultUrl} alt="AI 精修家具试摆效果图" />
            </div>
          ) : (
            <div className={`manual-stage ${!room ? "empty-stage" : ""}`}>
              {room ? (
                <div
                  ref={stageRef}
                  className="stage-canvas"
                  style={{ aspectRatio: `${room.width} / ${room.height}` }}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onPointerLeave={endDrag}
                >
                  <img className="room-photo" src={room.url} alt="客厅底图" draggable={false} />
                  {items.map((item) => (
                    <img
                      key={item.id}
                      className={`furniture-layer ${item.id === selectedId ? "selected" : ""}`}
                      src={item.url}
                      alt={item.name}
                      draggable={false}
                      style={{
                        left: `${item.x}%`,
                        top: `${item.y}%`,
                        width: `${item.width}%`,
                        transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`
                      }}
                      onPointerDown={(event) => {
                        event.preventDefault();
                        setSelectedId(item.id);
                        setDraggingId(item.id);
                        event.currentTarget.setPointerCapture(event.pointerId);
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-result">先上传客厅照片。</div>
              )}
            </div>
          )}

          {status ? <div className="manual-hint success">{status}</div> : null}
          {error ? <div className="manual-hint error">{error}</div> : null}
          <div className="manual-hint">建议：先把家具拖到大概位置和大小，再点 AI 精修。重要客户可重新生成 2-3 次选择最佳图。</div>
        </div>
      </section>
    </main>
  );
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function dataUrlToFile(dataUrl: string, filename: string) {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] || "image/png";
  const binary = atob(data);
  const array = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    array[i] = binary.charCodeAt(i);
  }
  return new File([array], filename, { type: mime });
}

async function resizeImageFile(file: File, maxSize: number, mimeType: "image/jpeg" | "image/png", quality: number) {
  const sourceUrl = URL.createObjectURL(file);
  const image = await loadImage(sourceUrl);
  URL.revokeObjectURL(sourceUrl);

  const ratio = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * ratio));
  const height = Math.max(1, Math.round(image.naturalHeight * ratio));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;

  if (mimeType === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(image, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mimeType, quality));
  if (!blob) return file;

  const name = file.name.replace(/\.[^.]+$/, mimeType === "image/png" ? ".png" : ".jpg");
  return new File([blob], name, { type: mimeType });
}

function estimateFormDataSize(files: File[]) {
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  return bytes / 1024 / 1024;
}
