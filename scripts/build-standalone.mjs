// 서버 없이 더블클릭으로 열리는 단일 HTML 생성: node scripts/build-standalone.mjs  →  dist/kakao-recap.html
// 분석 Web Worker도 문자열로 내장한다(Blob 워커). 워커를 못 쓰는 환경이면 화면 스레드에서 같은 엔진이 돈다.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const file = (p) => fileURLToPath(new URL(p, root));

const common = {
  bundle: true, write: false, format: 'iife', minify: true, jsx: 'automatic',
  tsconfig: file('tsconfig.json'),
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.NEXT_PUBLIC_STANDALONE': '"1"',
    'process.env.NEXT_PUBLIC_SITE_URL': '""', // 브라우저에는 process가 없어 치환하지 않으면 시작하자마자 멈춘다
    'import.meta.url': '"file:///standalone/"',
  },
  logLevel: 'error',
};

const [app, worker] = await Promise.all([
  build({ ...common, entryPoints: [file('scripts/standalone-entry.tsx')] }),
  build({ ...common, entryPoints: [file('lib/analyze.worker.ts')] }),
]);

const esc = (s) => s.replace(/<\/(script|style)/gi, '<\\/$1');
const jsonForScript = (s) => JSON.stringify(s).replace(/</g, '\u003c').split(String.fromCharCode(0x2028)).join('\u2028').split(String.fromCharCode(0x2029)).join('\u2029');
const css = read('app/globals.css').replace('@import "tailwindcss";', '*,*::before,*::after{box-sizing:border-box}h1,h2,h3,p,blockquote,ol,ul{margin:0}');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>2026 단톡방 대상 시상식</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@600;900&family=Noto+Sans+KR:wght@400;500;700&family=Nanum+Gothic+Coding:wght@400;700&family=Playfair+Display:wght@700;900&display=swap">
<style>${esc(css)}</style>
</head>
<body>
<div id="root"></div>
<script>window.__SAMPLE__=${jsonForScript(read('public/sample.txt'))};window.__WORKER_SRC__=${jsonForScript(worker.outputFiles[0].text)};</script>
<script>${esc(app.outputFiles[0].text)}</script>
</body>
</html>`;

mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/kakao-recap.html', root), html);
console.log(`dist/kakao-recap.html  ${(html.length / 1024).toFixed(0)} KB`);
