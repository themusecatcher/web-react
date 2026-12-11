/**
 * 图片格式转换（构建期把 png/jpg 转成 WebP/AVIF）
 * https://github.com/JonasKruckenberg/imagetools
 *
 * 只处理 src/assets/images 下的 png/jpg/jpeg，目录口径与 getImageUrl（src/utils/index.ts）的 glob 一致：
 * - svg 保持矢量、gif 可能带动画、已是 webp/avif 的源文件再转属有损二次编码，三者一律跳过；
 * - public 目录被 vite-imagetools 的 exclude 默认排除，favicon 等按原样拷贝；
 * - 开关与模式由 createVitePlugins 用 isBuild 共同约束，开发模式不转码，由 Vite 按原图处理。
 *
 * 命中目录的位图统一走 defaultDirectives，业务侧无需手写 ?format=webp。
 *
 * 版本约束：vite-imagetools v11/v12 的 peer 要求 vite>=8；切到面向 Vite ≤7 的旧构建配置
 * （build/vite/build-config 的 'old'）时，需降级到 v10.x（peer 为 vite>=7）。
 *
 * 注意：该目录只放图片。glob 已不带 ?url，非资源模块（.ts/.json 等）会被当普通模块导入，
 * 与 getImageUrl 的 string 返回值契约不符。
 */
import type { Plugin } from 'vite'
import { imagetools } from 'vite-imagetools'

/** 参与转换的路径：src/assets/images 下的 png/jpg/jpeg（正则同时对 id 自带的查询串放行） */
const IMAGE_INCLUDE_RE = /[\\/]src[\\/]assets[\\/]images[\\/][^?]+\.(?:png|jpe?g)(?:\?.*)?$/i

/** 质量缺省值：env 未定义、留空（Number('') 得到 0）或写错时都用它 */
const DEFAULT_QUALITY = 82

export function configImagePlugin(format: 'webp' | 'avif' = 'webp', quality = DEFAULT_QUALITY): Plugin[] {
  // format 非 avif 一律按 webp 处理，避免把非法指令传给插件
  const targetFormat = format === 'avif' ? 'avif' : 'webp'
  // 质量按 1-100 取整；非有限数或非正数回落到默认值，防止生成 quality=0 的糊图
  const normalizedQuality = Number.isFinite(quality) && quality > 0 ? Math.round(quality) : DEFAULT_QUALITY
  const targetQuality = Math.min(100, Math.max(1, normalizedQuality))
  return [
    imagetools({
      include: IMAGE_INCLUDE_RE,
      // 命中目录的位图统一转换：import 处不用再写查询参数
      defaultDirectives: new URLSearchParams({
        format: targetFormat,
        quality: String(targetQuality)
      })
    })
  ]
}
