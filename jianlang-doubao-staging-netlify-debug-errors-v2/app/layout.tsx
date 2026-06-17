import type { Metadata } from "next";
import "./globals.css";
import { AppNav } from "@/components/AppNav";

export const metadata: Metadata = {
  title: "简朗家具试摆工具",
  description: "上传客厅照片和家具透明 PNG，手动摆放并下载效果图"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="app-shell">
          <AppNav />
          {children}
        </div>
      </body>
    </html>
  );
}
