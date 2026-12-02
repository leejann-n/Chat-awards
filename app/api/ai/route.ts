import Anthropic from '@anthropic-ai/sdk';
import { AI_KINDS, type AiKind } from '@/lib/ai';
import { checkRun, clientIp } from '@/lib/rateLimit';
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

// AI_ENABLED=false 로 끄거나 키가 없으면 AI 심사 자체를 감춘다. (켜기: 키 설정 + AI_ENABLED가 'false'가 아님)
const enabled = () => process.env.AI_ENABLED?.trim().toLowerCase() !== 'false' && !!process.env.ANTHROPIC_API_KEY;

// 화면이 AI 체크박스를 보여줄지 묻는 용도. 키 값은 절대 내보내지 않는다.
export async function GET() {
  return Response.json({ enabled: enabled() }, { headers: { 'Cache-Control': 'no-store' } });
}

// 요청 본문(대화 일부)은 어디에도 기록하지 않는다. 이 파일에는 console 출력이 없어야 한다.
export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!enabled()) return Response.json({ data: null, error: 'disabled' });
  // 키가 없거나 모델이 쓸 수 없는 답을 준 경우도 200 + data:null → 브라우저 콘솔에 오류가 찍히지 않고, 화면은 기본 문구로 대체한다.
  if (!apiKey) return Response.json({ data: null, error: 'no_api_key' });

  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return Response.json({ error: 'too_large' }, { status: 413 });

  let kind: AiKind | null = null;
  let payload: unknown = null;
  let run = '';
  try {
    const body = JSON.parse(text) as { kind?: unknown; payload?: unknown; run?: unknown };
    run = typeof body.run === 'string' && /^[\w-]{8,64}$/.test(body.run) ? body.run : '';
    if (AI_KINDS.includes(body.kind as AiKind)) {
      kind = body.kind as AiKind;
      payload = validatePayload(kind, body.payload);
    }
  } catch {
    /* 아래에서 400 */
  }
  if (!kind || !payload) return Response.json({ error: 'bad_request' }, { status: 400 });

  // 하루 사용 제한: 걸리면 200 + data:null → 화면은 AI 카드 없이 기본 문구로 정상 진행한다.
  if (!run || checkRun(clientIp(req.headers), run) === 'limited') return Response.json({ data: null, error: 'rate_limited' });

  const client = new Anthropic({ apiKey, timeout: 20_000, maxRetries: 0 });
  // 파싱·검증에 실패하면 한 번만 더 시도한다. 그래도 안 되면 502 → 화면은 기본 문구로 대체.
  const data = (await attempt(client, kind, payload)) ?? (await attempt(client, kind, payload));
  if (!data) return Response.json({ data: null, error: 'unusable' });
  return Response.json({ data });
}
