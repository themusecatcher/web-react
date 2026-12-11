import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { http } from '../src/http'

/**
 * http.uploadFile 契约测试
 *
 * 断言点放在「管线末端」（自定义 adapter）：只有真正经过 VAxios.request 的
 * cloneDeepWith → beforeRequestHook → 拦截器 → adapter 全链路，才能同时满足：
 * 1. FormData / File 未被深拷贝破坏；
 * 2. 自定义 RequestOptions（urlPrefix）被套用；
 * 3. Content-Type 被置为 false（交给浏览器补 multipart boundary）。
 *
 * 注意：不能 spy axios 实例的 request。那会在实例上遮蔽 VAxios.prototype.request，
 * 使 uploadFile 里的 this.request 被直接拦截，深拷贝与 beforeRequestHook 都不执行，
 * 断言（如 url 包含 '/upload'）会退化成恒真。
 */
describe('http.uploadFile', () => {
  const instance = http.getAxios()
  const originalAdapter = instance.defaults.adapter

  afterEach(() => {
    instance.defaults.adapter = originalAdapter
    vi.restoreAllMocks()
  })

  it('应走 VAxios.request 管线，且 FormData / File 不被深拷贝破坏', async () => {
    const requestSpy = vi.spyOn(http, 'request')
    let captured: InternalAxiosRequestConfig | undefined

    instance.defaults.adapter = async (config): Promise<AxiosResponse> => {
      captured = config as InternalAxiosRequestConfig
      return {
        data: { code: 200 },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: config as InternalAxiosRequestConfig
      }
    }

    const file = new File(['hello'], 'a.txt', { type: 'text/plain' })
    await http.uploadFile(
      { url: '/upload' },
      { file, name: 'avatar', data: { id: 1, tags: ['a', 'b'], empty: null } },
      { urlPrefix: '/api' }
    )

    // 1. 确实走公开 request 方法，而非直接调用 axios 实例
    expect(requestSpy).toHaveBeenCalledTimes(1)

    // 2. 深拷贝后仍是 FormData（cloneDeepWith 的原样保留分支生效）
    const data = captured?.data as FormData
    expect(data).toBeInstanceOf(FormData)
    expect(data.get('id')).toBe('1')
    expect(data.getAll('tags[]')).toEqual(['a', 'b'])
    expect(data.has('empty')).toBe(false)
    expect(data.get('avatar')).toBeInstanceOf(File)

    // 3. RequestOptions 生效：beforeRequestHook 拼上前缀（不经过 request 管线则仍是 '/upload'）
    expect(captured?.url).toBe('/api/upload')

    // 4. Content-Type 为 false：axios 不发送该头，交给浏览器生成 multipart boundary
    expect(captured?.headers.get('Content-Type')).toBe(false)
  })
})
