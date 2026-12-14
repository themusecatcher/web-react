/**
 * 【新版本配置】Vite ≥ 8.x / Rolldown + OXC 时代构建配置（可立即使用）
 *
 * 环境依赖要求：
 * - Vite ≥ 8.x：底层打包器 Rolldown，压缩器默认 OXC（本配置通过 output.minify.compress 控制）
 * - Terser（备选）：minifier 切换为 'terser' 时需安装 `pnpm i terser -D`
 * - Node ^22.12.0 || >=24.0.0（见 package.json engines）
 *
 * 使用方式（统一出口为 build-config/index.ts）：
 *   createBuildConfig(isBuild, 'new') // 'new' 为默认值，可省略
 *
 * 新旧配置项对应关系见 config-old.ts 头部映射表。
 */
import type { BuildOptions } from 'vite'

export function createNewBuildConfig(isBuild: boolean): BuildOptions {
  /**
   * 压缩器（唯一切换点）：'oxc'（默认）| 'terser'（需先安装：pnpm i terser -D）| false（不压缩/混淆）
   * - 'oxc'：Rolldown 内置 Oxc Minifier 在 output.minify 阶段压缩，下方 output.minify 的选项生效；
   * - 'terser'：由 vite:terser 插件在 renderChunk 阶段压缩。Vite 会按 build.minify 推导 output.minify
   *   （仅 'oxc' 时为 true，其余为 false 或 'dce-only'），两者不会同时生效，也就不存在双重压缩。
   */
  const minifier: 'oxc' | 'terser' | false = 'oxc'
  return {
    /*
      minify:
      设置为 false 可以禁用最小化混淆，或是用来指定使用哪种混淆器。
      默认为 'oxc'（Oxc Minifier），它比 terser 快 30-90 倍，压缩率只差 0.5%-2%。
      'esbuild' 在 Vite 8 下仍可用（需单独安装 esbuild），但已标记 deprecated，仅作兜底；
      当设置为 'terser' 时必须先安装 Terser（pnpm i terser -D），改上方 minifier 即可；
      此时 output.minify 会被跳过，如需移除 console/debugger 需启用下方 terserOptions。
      注意：minify 为 false 时 Rolldown 仍会收到 'dce-only'（保留死代码消除），并非完全停用压缩；
      在 lib 模式下使用 'es' 时，build.minify 选项不会缩减空格，因为会移除掉 pure 标注，导致破坏 tree-shaking。
    */
    minify: minifier, // 类型：boolean | 'oxc' | 'terser' | 'esbuild'，客户端构建默认为 'oxc'，SSR 构建默认为 false
    // 备选压缩器 terser（Vite 8 下仍可用）：需先安装 terser（pnpm i terser -D）
    // 将上方 minifier 改为 'terser' 后 output.minify 会被跳过；如需同时移除 console/debugger，
    // 取消下方 terserOptions 的注释（OXC 的 dropConsole 在 terser 模式下不生效）
    // terserOptions: {
    //   // 在打包代码时移除 console、debugger 和注释
    //   compress: {
    //     drop_console: isBuild, // 生产环境时移除 console
    //     drop_debugger: isBuild // 默认 true
    //   },
    //   format: {
    //     comments: !isBuild // 开发环境保留注释，生产环境删除注释（terser 语义：true=保留注释，与 drop_console 相反，故取反）
    //   }
    // },
    // 把依赖按组分块（Vite 8 底层为 Rolldown，rollupOptions 已是 rolldownOptions 的弃用别名）
    rolldownOptions: {
      output: {
        // OXC 压缩器选项（对应旧版 terserOptions 的 drop_console / drop_debugger），仅在 minifier 为 'oxc' 时注入
        // 对象形式下 compress / mangle / codegen 默认均为 true，这里只覆盖 compress 的两个开关，不影响混淆
        // 注释保留由输出层 comments 控制：build.minify 为 'oxc' 时 Vite 已默认关闭 jsdoc / legal / annotation
        // （lib 模式且 format 为 'es' 时 annotation 例外），故旧版 format.comments 无需迁移
        // 若需保留 license 注释，用 minify.codegen.legalComments（'none' | 'inline' | 'eof' | 'external'）指定
        // https://rolldown.rs/reference/OutputOptions.minify
        ...(minifier === 'oxc'
          ? {
              minify: {
                compress: {
                  dropConsole: isBuild, // 等价于旧版 drop_console：生产环境时移除 console（camelCase，默认 false）
                  dropDebugger: isBuild // 等价于旧版 drop_debugger：移除 debugger 语句（默认 true）
                }
              }
            }
          : {}),
        // 打包优化：把不常变动的第三方依赖包拆到独立分包中，这样每次打包时这些包保持不变，从而实现缓存
        // Rolldown 的 output.manualChunks（Rollup 兼容选项）已弃用，改用 codeSplitting.groups
        // （manualChunks 仅保留 deprecated 的函数形式，且与 codeSplitting 同时指定时会被忽略）
        // https://rolldown.rs/reference/OutputOptions.codeSplitting
        //
        // 【分组依据：按「模块何时被需要」划分，不按「来自哪个 npm 包」划分】
        // 未配置 groups 时也会自动分包（入口与动态 import() 各成 chunk，被多处引用的模块按「引用它的入口集合」
        // 提升为 common chunk）；手动分组不关闭自动分包，只是把命中组的模块从引用图结果中「抢」到指定 chunk，
        // 未命中的仍按自动规则落位。
        // groups 默认会把组内模块连同其依赖（includeDependenciesRecursively 默认 true，递归且不受 minSize 约束）
        // 合并进同一个 chunk；entriesAware 默认 false，此时任一入口用到组内任一模块，整包都会被加载。
        // 因此只给「被所有 chunk 共享、升级频率低」的框架/工具库分组：当前为 react 内核、antd、通用工具库三组；
        // 其余依赖交给引用图，仅懒加载路由用到的库随该路由 chunk 加载。刻意不做 [\\/]node_modules[\\/] 兜底合并，
        // 否则会把仅懒加载路由用到的库固定成首屏预加载包；新增分组前也需确认该包确实在首屏链路上。
        // 注意：groups 按数组顺序匹配、命中即归组（也可用 priority 控制）；正则统一用 `[\\/]` 匹配分隔符
        // 且包名后紧跟分隔符，避免前缀命中（如 react 命中 react-is、antd 命中 antd-mobile 这类包）。
        codeSplitting: {
          groups: [
            // 框架内核（升级频率最低）
            {
              test: /[\\/]node_modules[\\/](?:react|react-dom|react-router|react-router-dom|zustand)[\\/]/,
              name: 'react-vendor'
            },
            // 基础组件库（含 @ant-design/* 内部依赖）
            { test: /[\\/]node_modules[\\/](?:antd|@ant-design)[\\/]/, name: 'antd-vendor' },
            // 通用工具库（预留：apis/http/utils 当前未被入口引用，该 chunk 暂不产出；接入接口层后才会生效）
            { test: /[\\/]node_modules[\\/](?:axios|lodash-es|qs|date-fns)[\\/]/, name: 'utils-vendor' }
          ]
        }
        // 【可选：页面/视图手动分组】把以下分组追加到上方 groups 数组末尾即可（也可整体替换上方分组）
        // 注意：Vite 7 的 manualChunks 对象形式 { 'group-user': ['./src/views/UserDetails', ...] } 在此不可用，
        // codeSplitting.groups 只接受数组，靠 test（string / RegExp / 函数，省略时匹配所有模块）匹配模块 id，
        // 故改为按页面文件路径圈定；name 也可写成函数 (id) => string | null，返回 null 表示该模块不归此组。
        // id 为 Rolldown 模块标识：文件模块是 resolve 后的绝对路径（Windows 用 `\`，故下方先归一为 `/`），
        // 派生模块可能带 ?raw/?url 等查询串（不被 endsWith 命中属预期）。
        // {
        //   name: 'group-user',
        //   test: (id) => ['UserDetails', 'UserDashboard'].some((name) =>
        //     id.replace(/\\/g, '/').endsWith(`/src/views/${name}.tsx`)
        //   ),
        //   // 等价正则：/[\\/]src[\\/]views[\\/]User(?:Details|Dashboard)\.tsx$/
        //   entriesAware: true, // 组内模块再按「实际引用它的入口」细分，避免多个页面并成整包被首屏预加载
        //   // includeDependenciesRecursively: false, // 关闭递归吸入后依赖可能留在入口 chunk，官方建议配合 strictExecutionOrder
        //   priority: 10 // 多组同时命中时优先级高者胜，同优先级取数组靠前者
        // }
        // 另注意：手动移组若引入循环依赖，Rolldown 可能额外生成 runtime chunk（形如 assets/runtime-[hash].js），
        // 用于保障 chunk 的执行顺序，属正常产物。
        // 处理使用中文命名的静态资源（例如：图片），以避免某些服务器不兼容中文命名的资源的情况
        // assetFileNames: (assetInfo) => {
        //   // console.log('assetInfo name', assetInfo.names[0])
        //   if (/[\u4e00-\u9fa5]/.test(assetInfo.names[0])) {
        //     return 'assets/[hash][extname]'
        //   }
        //   return 'assets/[name]-[hash][extname]'
        // }
      }
    }
    // 静态资源分类打包配置（等价于旧版 rollupOptions 静态资源分类块）
    // 与上方 rolldownOptions 同层级：启用时请把 output 合并进去，不可重复声明 rolldownOptions
    // https://vite.dev/config/build-options#build-rolldownoptions
    // rolldownOptions: {
    //   output: {
    //     entryFileNames: `js/[name]-[hash].js`, // 入口文件输出配置
    //     chunkFileNames: `js/[name]-[hash].js`, // 自定义命名代码分割中产生的 chunk
    //     assetFileNames: 'assets/[ext]/[name]-[hash].[ext]' // 静态资源分类打包
    //   }
    // }
  }
}
