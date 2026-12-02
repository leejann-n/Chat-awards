// 서버 없이 더블클릭으로 열리는 단일 HTML 생성: node scripts/build-standalone.mjs  →  dist/kakao-recap.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

const js = await build({
  entryPoints: [new URL('scripts/standalone-entry.tsx', root).pathname.replace(/^\/([A-Za-z]:)/, '$1')],
  bundle: true, write: false, format: 'iife', minify: true, jsx: 'automatic',
  tsconfig: new URL('tsconfig.json', root).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_STANDALONE': '"1"' },
  logLevel: 'error',
});

const esc = (s) => s.replace(/<\/(script|style)/gi, '<\/$1');
const css = read('app/globals.css').replace('@import "tailwindcss";', '*,*::before,*::after{box-sizing:border-box}h1,h2,p,blockquote,ol,ul{margin:0}');
const sample = JSON.stringify(read('public/sample.txt')).replace(/</g, '\u003c');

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
<script>window.__SAMPLE__=${sample};</script>
<script>${esc(js.outputFiles[0].text)}</script>
</body>
</html>`;

mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/kakao-recap.html', root), html);
console.log(`dist/kakao-recap.html  ${(html.length / 1024).toFixed(0)} KB`);
