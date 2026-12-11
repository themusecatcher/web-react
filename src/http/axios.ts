import type { AxiosRequestConfig, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios'

import axios from 'axios'
import { AxiosCanceler } from './axiosCancel'
import { isFunction } from 'utils/is'
import { cloneDeepWith } from 'lodash-es'

import type { RequestOptions, CreateAxiosOptions, Result, UploadFileParams } from './types'

export * from './axiosTransform'

/**
 * @description: axios 模块
 */
export class VAxios {
  private axiosInstance: AxiosInstance
  private options: CreateAxiosOptions

  constructor(options: CreateAxiosOptions) {
    this.options = options
    this.axiosInstance = axios.create(options)
    this.setupInterceptors()
  }

  getAxios(): AxiosInstance {
    return this.axiosInstance
  }

  /**
   * @description: 重新配置 axios
   */
  configAxios(config: CreateAxiosOptions) {
    if (!this.axiosInstance) {
      return
    }
    // 同步最新配置后重建实例：createAxios 内部会重新注册拦截器，
    // 否则重建后的实例丢失全部请求/响应拦截器
    this.options = config
    this.createAxios(config)
  }

  /**
   * @description: 设置通用 header
   */
  setHeader(headers: any): void {
    if (!this.axiosInstance) {
      return
    }
    Object.assign(this.axiosInstance.defaults.headers, headers)
  }

  /**
   * @description: 创建 axios 实例
   */
  private createAxios(config: CreateAxiosOptions): void {
    this.axiosInstance = axios.create(config)
    this.setupInterceptors()
  }

  private getTransform() {
    const { transform } = this.options
    return transform
  }

  /**
   * @description: 文件上传（multipart/form-data）
   * 通过 this.request 发送，复用 URL 前缀、RequestOptions、拦截器等正常请求管线
   */
  uploadFile<T = any>(config: AxiosRequestConfig, params: UploadFileParams, options?: RequestOptions) {
    const formData = new FormData()
    const fieldName = params.name || 'file'
    const files = Array.isArray(params.file) ? params.file : [params.file]

    files.forEach((file) => {
      if (params.filename && files.length === 1) {
        formData.append(fieldName, file, params.filename)
      } else {
        formData.append(fieldName, file)
      }
    })

    const extraData = params.data
    if (extraData) {
      Object.keys(extraData).forEach((key) => {
        const value = extraData[key]
        if (value === undefined || value === null) {
          return
        }
        if (Array.isArray(value)) {
          value.forEach((item) => {
            if (item !== undefined && item !== null) {
              formData.append(`${key}[]`, item)
            }
          })
          return
        }

        formData.append(key, value)
      })
    }

    return this.request<T>(
      {
        ...config,
        method: 'POST',
        data: formData,
        headers: {
          ...(config.headers as Recordable),
          // FormData 的 Content-Type 必须由浏览器自动生成（带 boundary）：
          // createAxios 注入的默认头是 application/json，而 axios 1.x 的 transformRequest
          // 命中 JSON 头时会把 FormData 序列化成 JSON（File/Blob 变成空对象，文件内容丢失）；
          // 置为 false 可让 axios 删除该头，交由浏览器按 FormData 自动补齐 multipart + boundary。
          // 放在展开之后，确保调用方传入的 Content-Type 不会覆盖该安全默认值。
          'Content-Type': false
        }
      },
      options
    )
  }

  get<T = any>(config: AxiosRequestConfig, options?: RequestOptions): Promise<T> {
    return this.request({ ...config, method: 'GET' }, options)
  }

  post<T = any>(config: AxiosRequestConfig, options?: RequestOptions): Promise<T> {
    return this.request({ ...config, method: 'POST' }, options)
  }

  /**
   * @description: 请求方法*/
  request<T = any>(config: AxiosRequestConfig, options?: RequestOptions): Promise<T> {
    // FormData / Blob / File 必须按引用保留：深拷贝会丢失文件内容与内部状态。
    // 实测 lodash cloneDeep 对嵌套的 FormData/Blob 已按引用返回（未知 tag 且父级存在时原样返回），
    // 此处仍显式兜底，避免未来 lodash 行为变化或调用形态改变时静默损坏上传体。
    let conf: AxiosRequestConfig = cloneDeepWith(config, (value) => {
      if (typeof FormData !== 'undefined' && value instanceof FormData) {
        return value
      }
      if (typeof Blob !== 'undefined' && value instanceof Blob) {
        return value
      }
    })
    const transform = this.getTransform()

    const { requestOptions } = this.options

    const opt: RequestOptions = Object.assign({}, requestOptions, options)

    const { beforeRequestHook, requestCatch, transformRequestData } = transform || {}
    if (beforeRequestHook && isFunction(beforeRequestHook)) {
      conf = beforeRequestHook(conf, opt)
    }

    // 这里重新 赋值成最新的配置
    // @ts-expect-error 追加自定义 requestOptions 属性
    conf.requestOptions = opt
    // console.log(opt)
    return new Promise((resolve, reject) => {
      this.axiosInstance
        .request<any, AxiosResponse<Result>>(conf)
        .then((res: AxiosResponse<Result>) => {
          // 请求是否被取消
          const isCancel = axios.isCancel(res)
          if (transformRequestData && isFunction(transformRequestData) && !isCancel) {
            try {
              const ret = transformRequestData(res, opt)
              resolve(ret)
            } catch (err) {
              reject(err || new Error('request error!'))
            }
            return
          }
          resolve(res as unknown as Promise<T>)
        })
        .catch((e: Error) => {
          if (requestCatch && isFunction(requestCatch)) {
            reject(requestCatch(e))
            return
          }
          reject(e)
        })
    })
  }

  /**
   * @description: 拦截器配置
   */
  private setupInterceptors() {
    const transform = this.getTransform()
    if (!transform) {
      return
    }
    const { requestInterceptors, requestInterceptorsCatch, responseInterceptors, responseInterceptorsCatch } = transform

    const axiosCanceler = new AxiosCanceler()

    // 请求拦截器配置处理
    this.axiosInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      const ignoreCancelToken = (config.headers as Recordable)?.ignoreCancelToken
      const ignoreCancel =
        ignoreCancelToken !== undefined ? ignoreCancelToken : this.options.requestOptions?.ignoreCancelToken

      !ignoreCancel && axiosCanceler.addPending(config)
      if (requestInterceptors && isFunction(requestInterceptors)) {
        // @ts-expect-error: axios interceptor type mismatch between AxiosRequestConfig and InternalAxiosRequestConfig
        config = requestInterceptors(config, this.options)
      }
      return config
    }, undefined)

    // 请求拦截器错误捕获
    requestInterceptorsCatch &&
      isFunction(requestInterceptorsCatch) &&
      this.axiosInstance.interceptors.request.use(undefined, requestInterceptorsCatch)

    // 响应结果拦截器处理
    this.axiosInstance.interceptors.response.use((res: AxiosResponse<any>) => {
      res && axiosCanceler.removePending(res.config)
      if (responseInterceptors && isFunction(responseInterceptors)) {
        res = responseInterceptors(res)
      }
      return res
    }, undefined)

    // 响应结果拦截器错误捕获
    responseInterceptorsCatch &&
      isFunction(responseInterceptorsCatch) &&
      this.axiosInstance.interceptors.response.use(undefined, responseInterceptorsCatch)
  }
}
