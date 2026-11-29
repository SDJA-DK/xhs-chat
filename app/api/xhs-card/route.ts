'use client'
import { useState, useRef, useEffect, FormEvent } from 'react'

interface XhsNote {
  title: string
  author: string
  desc: string
  images: string[]
  imageCount: number
  likedCount: string
  commentCount: string
  collectedCount: string
  comments: { user: string; content: string; ipLocation: string }[]
  url: string
}

interface ChatMsg {
  role: 'user' | 'assistant'
  text: string
  xhsNote?: XhsNote | null
  xhsLoading?: boolean
  xhsLoadingText?: string
}

function extractXhsUrl(text: string): string | null {
  const m = text.match(
    /https?:\/\/(xhslink\.com\/[A-Za-z0-9]+|www\.xiaohongshu\.com\/(?:explore|discovery\/item)\/[a-f0-9]+[^\s]*)/
  )
  return m ? m[0] : null
}

function XhsSkeleton({ loadingText }: { loadingText: string }) {
  return (
    <div style={cardStyle}>
      <div style={{ width: '100%', height: 180, background: 'linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.5s infinite', borderRadius: '8px 8px 0 0' }} />
      <div style={{ padding: 12 }}>
        <div style={{ height: 16, background: '#eee', borderRadius: 4, marginBottom: 8, width: '70%' }} />
        <div style={{ height: 12, background: '#eee', borderRadius: 4, marginBottom: 6, width: '100%' }} />
        <div style={{ height: 12, background: '#eee', borderRadius: 4, width: '60%' }} />
      </div>
      <div style={{ padding: '8px 12px', color: '#999', fontSize: 12 }}>{loadingText}</div>
      <style>{`@keyframes shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }`}</style>
    </div>
  )
}

function XhsCard({ note }: { note: XhsNote }) {
  return (
    <a href={note.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
      <div style={cardStyle}>
        {note.images[0] && (
          <div style={{ position: 'relative' }}>
            <img src={`/api/xhs-proxy-img?url=${encodeURIComponent(note.images[0])}`} alt={note.title} style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: '8px 8px 0 0', display: 'block' }} />
            {note.imageCount > 1 && (
              <span style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', padding: '2px 8px', borderRadius: 12, fontSize: 12 }}>
                🖼 {note.imageCount}
              </span>
            )}
          </div>
        )}
        <div style={{ padding: 12 }}>
          <div style={{ fontWeight: 600, fontSize: 15, lineHeight: '1.4', marginBottom: 6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any, overflow: 'hidden' }}>
            {note.title}
          </div>
          {note.desc && (
            <div style={{ fontSize: 13, color: '#666', lineHeight: '1.5', marginBottom: 8, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' as any, overflow: 'hidden' }}>
              {note.desc}
            </div>
          )}
          <div style={{ fontSize: 12, color: '#999', display: 'flex', gap: 12 }}>
            <span>@{note.author}</span>
            <span>❤️ {note.likedCount}</span>
            <span>💬 {note.commentCount}</span>
            <span>⭐ {note.collectedCount}</span>
          </div>
        </div>
        <div style={{ padding: '6px 12px', borderTop: '1px solid #f0f0f0', fontSize: 11, color: '#ff2442' }}>
          📕 小红书笔记
        </div>
      </div>
    </a>
  )
}

const cardStyle: React.CSSProperties = {
  width: 300,
  border: '1px solid #ffe0e6',
  borderRadius: 8,
  overflow: 'hidden',
  background: '#fff',
  boxShadow: '0 2px 8px rgba(255,36,66,0.08)',
  margin: '8px 0',
}

export default function Home() {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [xhsLoading, setXhsLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    if (xhsLoading) { alert('内容还在加载中，稍等一下就好～'); return }

    setInput('')
    const xhsUrl = extractXhsUrl(text)
    const userMsg: ChatMsg = { role: 'user', text }

    if (xhsUrl) {
      userMsg.xhsLoading = true
      userMsg.xhsLoadingText = '📕 正在读取笔记…'
      setMessages((prev) => [...prev, userMsg])
      setXhsLoading(true)

      try {
        const cardRes = await fetch('/api/xhs-card', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: xhsUrl }) })
        const cardData = await cardRes.json()
        if (!cardData.ok) throw new Error(cardData.error)
        const note: XhsNote = cardData.note

        setMessages((prev) => prev.map((m, i) => i === prev.length - 1 ? { ...m, xhsNote: note, xhsLoading: true, xhsLoadingText: `正在加载图片 0/${note.imageCount}…` } : m))

        let imageBlocks: { base64: string; mime: string }[] = []
        if (note.images.length > 0) {
          const imgRes = await fetch('/api/xhs-images', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urls: note.images }) })
          const imgData = await imgRes.json()
          if (imgData.ok) imageBlocks = imgData.images.filter((img: any) => img.base64)
        }

        setMessages((prev) => prev.map((m, i) => i === prev.length - 1 ? { ...m, xhsLoading: false } : m))
        setXhsLoading(false)
        setLoading(true)

        const aiUserContent: any[] = [{ type: 'text', text: `用户分享了一条小红书笔记：\n标题：${note.title}\n作者：${note.author}\n正文：${note.desc}\n点赞：${note.likedCount} 评论：${note.commentCount} 收藏：${note.collectedCount}\n${note.comments.length > 0 ? '\n评论区：\n' + note.comments.map((c) => `${c.user}：${c.content}`).join('\n') : ''}\n\n${text !== xhsUrl ? '用户说：' + text : '请描述这篇笔记的内容，包括图片里你看到的东西。'}` }]
        for (const img of imageBlocks) { aiUserContent.push({ type: 'image_url', image_url: { url: `data:${img.mime};base64,${img.base64}` } }) }

        const chatRes = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'system', content: '你是一个友好的 AI 助手。用户分享了小红书笔记给你，请阅读笔记内容和图片，给出有帮助的回应。' }, { role: 'user', content: aiUserContent }] }) })
        const chatData = await chatRes.json()
        setMessages((prev) => [...prev, { role: 'assistant', text: chatData.ok ? chatData.reply : '抱歉，AI 回复失败了：' + chatData.error }])
        setLoading(false)
      } catch (err: any) {
        setMessages((prev) => prev.map((m, i) => i === prev.length - 1 ? { ...m, xhsLoading: false, xhsLoadingText: '❌ 加载失败：' + err.message } : m))
        setXhsLoading(false)
      }
    } else {
      setMessages((prev) => [...prev, userMsg])
      setLoading(true)
      const history = [...messages, userMsg].map((m) => ({ role: m.role, content: m.text }))
      const chatRes = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'system', content: '你是一个友好的 AI 助手。' }, ...history] }) })
      const chatData = await chatRes.json()
      setMessages((prev) => [...prev, { role: 'assistant', text: chatData.ok ? chatData.reply : '抱歉，回复失败了' }])
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#f5f5f5', fontFamily: '-apple-system, sans-serif' }}>
      <div style={{ padding: '12px 16px', background: '#ff2442', color: '#fff', fontWeight: 600, fontSize: 16, textAlign: 'center' }}>📕 小红书 AI 助手</div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: '#999', marginTop: 60 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📕</div>
            <div>发一条小红书链接给我</div>
            <div style={{ fontSize: 13, marginTop: 4 }}>我能看到笔记内容和每张图片哦</div>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 12 }}>
            <div style={{ maxWidth: '80%' }}>
              {msg.text && <div style={{ padding: '10px 14px', borderRadius: 12, background: msg.role === 'user' ? '#ff2442' : '#fff', color: msg.role === 'user' ? '#fff' : '#333', fontSize: 14, lineHeight: '1.6', whiteSpace: 'pre-wrap', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>{msg.text}</div>}
              {msg.xhsLoading && <XhsSkeleton loadingText={msg.xhsLoadingText || '加载中…'} />}
              {msg.xhsNote && !msg.xhsLoading && <XhsCard note={msg.xhsNote} />}
            </div>
          </div>
        ))}
        {loading && <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 12 }}><div style={{ padding: '10px 14px', borderRadius: 12, background: '#fff', color: '#999', fontSize: 14 }}>思考中…</div></div>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8, padding: '12px 16px', background: '#fff', borderTop: '1px solid #eee' }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="发小红书链接或聊天…" style={{ flex: 1, padding: '10px 14px', border: '1px solid #ddd', borderRadius: 20, fontSize: 14, outline: 'none' }} />
        <button type="submit" disabled={loading} style={{ padding: '10px 20px', background: '#ff2442', color: '#fff', border: 'none', borderRadius: 20, fontSize: 14, cursor: 'pointer' }}>发送</button>
      </form>
    </div>
  )
}
