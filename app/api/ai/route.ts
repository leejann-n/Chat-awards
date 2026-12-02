import Anthropic from '@anthropic-ai/sdk';
import { AI_KINDS, type AiKind } from '@/lib/ai';
import { SCHEMAS, SYSTEM, promptFor, sanitize, validatePayload } from '@/lib/aiSchema';

const MODEL = 'claude-haiku-5-5';
const MAX_BODY_BYTES = 150_000;
const MAX_TOKENS: Record<AiKind, number> = { events: 2000, people: 2500, speeches: 1500, quotes: 1500, prophecy: 2000 };

function parseJson(text: string): unknown {
  return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
}

// 한 번의 시도: 호출 → JSON 파싱 → 입력과 대조해 정리. 쓸 수 있는 결과가 없으면 null.
async function attempt(client: Anthropic, kind: AiKind, payload: unknown): Promise<unknown[] | null> {
  try {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS[kind],
      system: SYSTEM,
      messages: [{ role: 'user', content: promptFor(kind, payload) }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMAS[kind] as never } },
    });
    if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') return null;
    const block = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text');
    if (!block) return null;
    const data = sanitize(kind, parseJson(block.text), payload);
    return data.length ? data : null;
  } catch {
    // 대화 내용이 들어 있을 수 있으므로 오류 본문은 기록하지 않는다.
    return null;
  }
}

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  // 키가 없거나 모델이 쓸 수 없는 답을 준 경우도 200 + data:null → 브라우저 콘솔에 오류가 찍히지 않고, 화면은 기본 문구로 대체한다.
  if (!apiKey) return Response.json({ data: null, error: 'no_api_key' });

  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return Response.json({ error: 'too_large' }, { status: 413 });

  let kind: AiKind | null = null;
  let payload: unknown = null;
  try {
    const body = JSON.parse(text) as { kind?: unknown; payload?: unknown };
    if (AI_KINDS.includes(body.kind as AiKind)) {
      kind = body.kind as AiKind;
      payload = validatePayload(kind, body.payload);
    }
  } catch {
    /* 아래에서 400 */
  }
  if (!kind || !payload) return Response.json({ error: 'bad_request' }, { status: 400 });

  const client = new Anthropic({ apiKey, timeout: 20_000, maxRetries: 0 });
  // 파싱·검증에 실패하면 한 번만 더 시도한다. 그래도 안 되면 502 → 화면은 기본 문구로 대체.
  const data = (await attempt(client, kind, payload)) ?? (await attempt(client, kind, payload));
  if (!data) return Response.json({ data: null, error: 'unusable' });
  return Response.json({ data });
}
