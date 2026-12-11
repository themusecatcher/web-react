/**
 * @description: 请求结果集
 */
export enum ResultEnum {
  SUCCESS = 200,
  ERROR = -1,
  TIMEOUT = 10042,
  TYPE = 'success'
}

/**
 * @description: 请求方法
 */
export enum RequestEnum {
  GET = 'GET',
  POST = 'POST',
  PATCH = 'PATCH',
  PUT = 'PUT',
  DELETE = 'DELETE'
}

/**
 * @description:  常用的contentType类型
 */
export enum ContentTypeEnum {
  // json
  JSON = 'application/json;charset=UTF-8',
  // json
  TEXT = 'text/plain;charset=UTF-8',
  // x-www-form-urlencoded：HTML 表单默认编码，一般配合 qs 序列化
  FORM_URLENCODED = 'application/x-www-form-urlencoded;charset=UTF-8',
  // multipart/form-data：含文件上传时使用，一般配合 FormData（boundary 由浏览器自动生成）
  FORM_DATA = 'multipart/form-data;charset=UTF-8'
}
