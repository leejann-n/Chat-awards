// 단독 실행 HTML의 진입점: Next 없이 같은 화면(app/page.tsx)을 그대로 띄운다.
import { createRoot } from 'react-dom/client';
import Home from '../app/page';

createRoot(document.getElementById('root')!).render(<Home />);
