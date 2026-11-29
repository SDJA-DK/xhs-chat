import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json()
    if (!url) return NextResponse.json({ ok: false, error: '缺少 url' }, { status: 400 })

    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
      redirect: 'follow',
    })

    const html = await res.text()
    const match = html.match(/window\.__INITIAL_STATE__\s*=\s*({.+?})\s*<\/script>/)
    if (!match) return NextResponse.json({ ok: false, error: '无法解析页面数据' }, { status: 500 })

    const jsonStr = match[1].replace(/\\u002F/g, '/')
    let state: any
    try { state = JSON.parse(jsonStr) } catch { return NextResponse.json({ ok: false, error: 'JSON 解析失败' }, { status: 500 }) }

    const noteData = state?.note?.noteDetailMap?.[state?.note?.firstNoteId]?.note || state?.noteData?.data?.noteData || state?.noteData?.normalNotePreloadData
    if (!noteData) return NextResponse.json({ ok: false, error: '未找到笔记数据' }, { status: 500 })

    const images: string[] = (noteData.imageList || []).map((img: any) => {
      let imgUrl: string = img.urlDefault || img.url || img.infoList?.[0]?.url || ''
      if (imgUrl.startsWith('//')) imgUrl = 'https:' + imgUrl
      return imgUrl
    })

    const comments: any[] = []
    const commentSection = state?.note?.noteDetailMap?.[state?.note?.firstNoteId]?.comments || []
    for (const c of commentSection.slice(0, 10)) {
      comments.push({ user: c.userInfo?.nickname || '匿名', content: c.content || '', ipLocation: c.ipLocation || '' })
    }

    return NextResponse.json({ ok: true, note: {
      title: noteData.title || '', author: noteData.user?.nickname || noteData.user?.nick || '',
      desc: noteData.desc || '', images, imageCount: images.length,
      likedCount: noteData.interactInfo?.likedCount || '0', commentCount: noteData.interactInfo?.commentCount || '0',
      collectedCount: noteData.interactInfo?.collectedCount || '0', comments, url,
    }})
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 })
  }
}
