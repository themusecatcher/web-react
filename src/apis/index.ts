import type { AxiosRequestConfig } from 'axios'
import { http } from '@/http'
import { ContentTypeEnum } from '@/enums/httpEnum'
import type { RequestOptions, UploadFileParams } from '@/http/types'

/**
 * GET 请求
 * @param url 接口地址
 * @param params 查询参数，由 axios 序列化到 URL
 * @param options 请求选项（见 RequestOptions）
 */
export function getAction(url: string, params: object = {}, options: RequestOptions = {}) {
  return http.request(
    {
      url: url,
      method: 'get',
      params: params
    },
    options
  )
}

/**
 * POST JSON 请求（普通接口提交）
 * @param url 接口地址
 * @param params 请求体，由 axios 序列化为 JSON
 * @param options 请求选项
 */
export function postAction(url: string, params: object = {}, options: RequestOptions = {}) {
  return http.request(
    {
      url: url,
      method: 'post',
      data: params,
      headers: {
        'Content-Type': ContentTypeEnum.JSON
      }
    },
    options
  )
}

/**
 * POST 表单上传（multipart/form-data）
 *
 * 是 http.uploadFile 的便捷封装；普通 JSON 接口请用 postAction。
 * 不要手动设置 Content-Type，浏览器会按 FormData 自动补 boundary。
 *
 * @param url 接口地址
 * @param params 文件与附加字段：
 * - `file`：单文件或文件数组
 * - `name`：文件字段名，默认 `file`
 * - `filename`：自定义文件名，仅单文件生效
 * - `data`：附加字段，数组按 `key[]` 追加
 * @param config axios 配置，可传 `onUploadProgress`、`signal` 等
 * @param options 请求选项（见 RequestOptions）
 *
 * @example 单文件 + 附加字段
 * postForm('/api/upload', {
 *   file,
 *   name: 'avatar',
 *   filename: 'avatar.png',
 *   data: { bizId: 1 }
 * })
 *
 * @example 多文件（同一字段名）
 * postForm('/api/upload', {
 *   file: [file1, file2],
 *   name: 'files', // 后端若要求 files[]，改为 'files[]'
 *   data: { bizId: 1 }
 * })
 *
 * @example 多个不同的文件字段
 * postForm('/api/upload', {
 *   file: avatar,
 *   name: 'avatar',
 *   data: {
 *     documents: [doc1, doc2] // 追加为 documents[] 两次
 *   }
 * })
 *
 * @example 上传进度
 * postForm(
 *   '/api/upload',
 *   { file },
 *   {
 *     onUploadProgress: (event) => {
 *       if (event.total) {
 *         console.log(Math.round((event.loaded / event.total) * 100))
 *       }
 *     }
 *   }
 * )
 *
 * @example 取消上传
 * const controller = new AbortController()
 * postForm('/api/upload', { file }, { signal: controller.signal })
 * controller.abort()
 */
export function postForm(
  url: string,
  params: UploadFileParams,
  config: AxiosRequestConfig = {},
  options: RequestOptions = {}
) {
  return http.uploadFile({ ...config, url }, params, options)
}
