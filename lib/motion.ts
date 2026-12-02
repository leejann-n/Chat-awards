// 모션 줄이기 설정 (prefers-reduced-motion). 화면에 그리는 컴포넌트는 클라이언트에서만 쓰인다.
export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
