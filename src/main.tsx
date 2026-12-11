import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 全局基础样式（reset + body/a + 间距工具类）：统一在此引入一次，确保首屏即生效。
// 不要改回 vite.config.ts 的 css.preprocessorOptions.additionalData 注入——该文件会产出 CSS，
// 经 additionalData 会被复制进每个 less/scss 块，且在 CSS Module 中类名会被哈希（.mt10 变成 ._mt10_xxx）。
import './assets/less/global.less'
import App from './App'

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
