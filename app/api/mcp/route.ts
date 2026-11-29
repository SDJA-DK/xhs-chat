import { NextRequest, NextResponse } from 'next/server'

const TOOLS = [
  {
    name: 'fetch_xiaohongshu',
    description: '抓取小红书笔记的完整内容，包括标题、正文、作者、图片URL、点赞评论收藏数、评论区。传入小红书链接即可。',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: '小红书笔记链接，支持短链(xhslink.com)和长链(xiaohongshu.com)' }
      },
      required: ['url']
    }
  }
]

async function fetchXhs(url: string) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    },
    redirect: 'follow',
  })
  const html = await res.text()
  const match = html.match(/window\.__INITIAL_STATE__\s*=\s*({.+?})\s*<\/script>/)
  if (!match) throw new Error('无法解析页面数据')
  const jsonStr = match[1].replace(/\\u002F/g, '/')
  const state = JSON.parse(jsonStr)
  const noteData = state?.note?.noteDetailMap?.[state?.note?.firstNoteId]?.note || state?.noteData?.data?.noteData || state?.noteData?.normalNotePreloadData
  if (!noteData) throw new Error('未找到笔记数据')
  const images: string[] = (noteData.imageList || []).map((img: any) => {
    let imgUrl: string = img.urlDefault || img.url || img.infoList?.[0]?.url || ''
    if (imgUrl.startsWith('//')) imgUrl = 'https:' + imgUrl
    return imgUrl
  })
  return {
    title: noteData.title || '',
    author: noteData.user?.nickname || noteData.user?.nick || '',
    desc: noteData.desc || '',
    images,
    imageCount: images.length,
    likedCount: noteData.interactInfo?.likedCount || '0',
    commentCount: noteData.interactInfo?.commentCount || '0',
    collectedCount: noteData.interactInfo?.collectedCount || '0',
    url,
  }
}

function jsonRpcResponse(id: any, result: any) {
  return { jsonrpc: '2.0', id, result }
}

function jsonRpcError(id: any, code: number, message: string) {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

function handleRpc(body: any) {
  const { method, id, params } = body

  if (method === 'initialize') {
    return jsonRpcResponse(id, {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'xhs-mcp', version: '1.0.0' }
    })
  }

  if (method === 'notifications/initialized') {
    return jsonRpcResponse(id, {})
  }

  if (method === 'tools/list') {
    return jsonRpcResponse(id, { tools: TOOLS })
  }

  return null
}

async function handleToolCall(body: any) {
  const { id, params } = body
  const toolName = params?.name
  const args = params?.arguments || {}

  if (toolName === 'fetch_xiaohongshu') {
    try {
      const note = await fetchXhs(args.url)
      const text = [
        '📕 小红书笔记',
        '',
        '标题：' + note.title,
        '作者：@' + note.author,
        '',
        '正文：',
        note.desc,
        '',
        '互动数据：❤️ ' + note.likedCount + ' 💬 ' + note.commentCount + ' ⭐ ' + note.collectedCount,
        '',
        '图片数量：' + note.imageCount + ' 张',
        '图片链接：',
        ...note.images.map((u: string, i: number) => (i + 1) + '. ' + u),
        '',
        '原文链接：' + note.url
      ].join('\n')
      return jsonRpcResponse(id, { content: [{ type: 'text', text }] })
    } catch (e: any) {
      return jsonRpcResponse(id, { content: [{ type: 'text', text: '抓取失败：' + e.message }], isError: true })
    }
  }

  return jsonRpcError(id, -32601, '未知工具: ' + toolName)
}

export async function GET() {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode('event: endpoint\ndata: /api/mcp\n\n'))
    }
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    if (body.method === 'tools/call') {
      const result = await handleToolCall(body)
      return NextResponse.json(result)
    }

    const result = handleRpc(body)
    if (result) {
      return NextResponse.json(result)
    }

    return NextResponse.json(jsonRpcError(body.id, -32601, '未知方法: ' + body.method))
  } catch (e: any) {
    return NextResponse.json(jsonRpcError(null, -32700, e.message), { status: 400 })
  }
}
