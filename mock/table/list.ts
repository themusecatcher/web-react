// /api/table/list 的假数据：仅在 dev（VITE_USE_MOCK = true）生效，
// 生产/分析构建把 VITE_USE_MOCK 置为 false，不会把这些数据带进产物。
import { resultSuccess, doCustomTimes } from '../util'

const tableList = (pageSize: number) => {
  const result: any[] = []
  doCustomTimes(pageSize, () => {
    result.push({
      id: '@integer(10,999)',
      name: '@cname()',
      age: '@integer(10,50)',
      job: '@pick(["Player", "Developer", "Designer", "Tester", "Manager", "Actor"])',
      sex: '@pick(["boy", "girl"])',
      city: '@city()',
      date: `@date('yyyy-MM-dd')`,
      time: `@time('HH:mm')`,
      created: '@datetime'
    })
  })
  return result
}

export default [
  //表格数据列表
  {
    url: '/api/table/list',
    timeout: 1000,
    method: 'get',
    response: ({ query }: { query: Record<string, string> }) => {
      const page = Number(query?.page) || 1
      const pageSize = Number(query?.pageSize) || 10
      const list = tableList(pageSize)
      //并非真实，只是为了模拟搜索结果
      return resultSuccess({
        total: 100,
        page,
        pageSize,
        list
      })
    }
  }
]
