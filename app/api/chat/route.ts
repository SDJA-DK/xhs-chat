import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json()
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: 'deepseek-chat', messages, max_tokens: 2048 }),
    })
    const data = await res.json()
    if (!data.choices?.[0]?.message?.content) return NextResponse.json({ ok: false, error: 'AI 无响应' }, { status: 500 })
    return NextResponse.json({ ok: true, reply: data.choices[0].message.content })
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 })
  }
}
