import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContentTypeEnum } from '../src/enums/httpEnum'

const { request, uploadFile } = vi.hoisted(() => ({ request: vi.fn(), uploadFile: vi.fn() }))

vi.mock('@/http', () => ({
  http: { request, uploadFile }
}))

import { getAction, postAction, postForm } from '../src/apis'

/**
 * apis 请求封装契约测试
 *
 * postAction 负责 JSON，postForm 是 uploadFile 的 multipart 便捷封装；
 * 两者不能混用，避免普通接口被误发成 multipart。
 */
describe('apis 请求封装契约', () => {
  beforeEach(() => {
    request.mockReset()
    uploadFile.mockReset()
  })

  it('getAction 应使用 GET，并把参数交给 params', () => {
    const params = { page: 1 }
    getAction('/api/list', params, { errorMessageMode: 'none' })

    expect(request).toHaveBeenCalledWith({ url: '/api/list', method: 'get', params }, { errorMessageMode: 'none' })
  })

  it('postAction 应使用 JSON 请求体', () => {
    const params = { name: 'test' }
    postAction('/api/create', params)

    expect(request).toHaveBeenCalledWith(
      {
        url: '/api/create',
        method: 'post',
        data: params,
        headers: { 'Content-Type': ContentTypeEnum.JSON }
      },
      {}
    )
  })

  it('postForm 应委托 uploadFile 提交 multipart 表单', () => {
    const file = new Blob(['hello'], { type: 'text/plain' })
    const params = { file, name: 'avatar', data: { id: 1 } }
    const config = { onUploadProgress: vi.fn() }
    const options = { errorMessageMode: 'none' as const }

    postForm('/api/upload', params, config, options)

    expect(uploadFile).toHaveBeenCalledWith({ ...config, url: '/api/upload' }, params, options)
  })
})
