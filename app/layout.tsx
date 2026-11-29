export const metadata = {
  title: 'XHS Chat',
  description: '小红书链接预览 + AI 聊天',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  )
}
