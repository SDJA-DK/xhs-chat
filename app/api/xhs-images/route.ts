import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const { urls } = await req.json()
    if (!urls || !Array.isArray(urls)) return NextResponse.json({ ok: false, error: '缺少 urls 数组' }, { status: 400 })

    const results = await Promise.all(
      urls.map(async (imgUrl: string) => {
        try {
          const res = await fetch(imgUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15', Referer: 'https://www.xiaohongshu.com/' } })
          if (!res.ok) return { url: imgUrl, base64: null, mime: null }
          const buffer = await res.arrayBuffer()
          const base64 = Buffer.from(buffer).toString('base64')
          const mime = res.headers.get('content-type') || 'image/jpeg'
          return { url: imgUrl, base64, mime }
        } catch { return { url: imgUrl, base64: null, mime: null } }
      })
    )
    return NextResponse.json({ ok: true, images: results })
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 })
  }
}
