/**
 * useDefer —— 逐帧解锁渲染（分步加载，削掉首屏白屏与长任务）
 *
 * 把「一次渲染上百条列表 / 一批重组件」拆成 N 份：每帧解锁 1 份，`defer(n)` 为 true 时才渲染第 n 份。
 * 第 1 份在首帧出现，N 份约耗时 N/60 秒（60fps 下）。
 *
 * 关键点：
 * - 返回的是**判定函数**而不是响应式值，必须在本组件渲染期间调用（JSX / useMemo 内）；
 *   先存进 ref 或事件回调再读，拿到的只是当次渲染的快照。
 * - 进度只增不减：`total` 变大时从当前进度续跑，已渲染的内容不会消失重放；
 *   `total` 变小时立即视为已全部解锁，不再调度新帧。
 * - `total` 会规范化为非负整数：小数截断，0 / 负数 / NaN / Infinity 一律按 0 处理，此时判定恒为 false。
 * - 卸载或 `total` 变化时取消未执行的帧，不会在卸载后 setState。
 *
 * 实现要点：state 只负责触发重渲染，rAF 回调通过 ref 镜像读取最新进度 —— rAF 回调是一次性闭包，
 * 直接读 state 只会拿到调度时的旧值（进度永远停在 1）；而把「调度下一帧」塞进 setState 的 updater 里，
 * 又会因为 StrictMode 双调用 updater 产生重复的帧链。职责分开最稳。
 *
 * @param total 需要逐帧解锁的份数（通常等于列表条数）；每帧一份，故也等于总帧数，建议 <= 60
 * @returns 判定函数：第 n 份可渲染时返回 true（`defer(0)` 恒为 true）
 *
 * @example 长列表：首屏只渲染前几条，其余每帧补一条
 * ```tsx
 * import { useDefer } from '@/utils/useDefer'
 *
 * export default function UserList({ list }: { list: Item[] }) {
 *   const defer = useDefer(list.length)
 *
 *   return (
 *     <>
 *       {list.map((item, index) => (defer(index + 1) ? <UserRow key={item.id} data={item} /> : null))}
 *     </>
 *   )
 * }
 * ```
 *
 * @example 重组件：错峰挂载图表 / 地图 / 富文本
 * ```tsx
 * const defer = useDefer(20)
 *
 * return (
 *   <>
 *     {defer(1) && <HeavyChart />}
 *     {defer(5) && <MapPanel />}
 *     {defer(20) && <RichEditor />}
 *   </>
 * )
 * ```
 */

import { useEffect, useRef, useState } from 'react'

/** 目标帧数（= 需解锁份数）：小数截断，NaN / Infinity / 负数一律按 0 处理 */
function toFrameCount(total: number): number {
  return Number.isFinite(total) ? Math.max(0, Math.trunc(total)) : 0
}

export function useDefer(total: number): (n: number) => boolean {
  const frames = toFrameCount(total)
  const [unlockedFrames, setUnlockedFrames] = useState(0)
  // 进度镜像：rAF 回调是一次性闭包，读不到最新 state，只能从 ref 取当前进度
  const unlockedRef = useRef(0)

  useEffect(() => {
    let frameId = 0

    // 每帧解锁一份，解锁完最后一份即停止调度（frameId = 0 表示当前没有存活帧）
    function advanceFrame() {
      unlockedRef.current = Math.min(unlockedRef.current + 1, frames)
      setUnlockedFrames(unlockedRef.current)
      frameId = unlockedRef.current < frames ? requestAnimationFrame(advanceFrame) : 0
    }

    // 从当前进度续跑：total 变化不重置进度，避免已渲染内容消失后逐帧重放
    if (unlockedRef.current < frames) frameId = requestAnimationFrame(advanceFrame)
    // 卸载 / total 变化时取消未执行的帧，避免卸载后 setState
    return () => cancelAnimationFrame(frameId)
  }, [frames])

  return function defer(n: number) {
    return unlockedFrames >= n
  }
}
