/**
 * 【旧版本配置】Vite ≤ 7.x / Rollup + esbuild 时代构建配置（可立即使用）
 *
 * 环境依赖要求：
 * - Vite ≤ 7.x：底层打包器为 Rollup，压缩器默认 esbuild
 *   （Vite 8 起已切换为 Rolldown：rollupOptions 仅作为 rolldownOptions 的弃用别名保留，仍可正常构建；
 *    若两者同时显式指定，以 rolldownOptions 为准）
 * - Terser：minify 使用 'terser' 时需安装 `pnpm i terser -D`
 * - Node ^22.12.0 || >=24.0.0（见 package.json engines）
 *
 * 使用方式（统一出口为 build-config/index.ts）：
 *   createBuildConfig(isBuild, 'old')
 *
 * 新旧配置等价映射表：
 * | 旧版本（本文件）                            | 新版本等价实现（config-new.ts）                           |
 * |---------------------------------------------|-----------------------------------------------------------|
 * | build.rollupOptions                         | build.rolldownOptions（旧名仅作别名保留，官方要求改用新名）|
 * | output.manualChunks（对象/函数形式）         | output.codeSplitting.groups（对象形式需改写为 groups）     |
 * | output.onlyExplicitManualChunks（仅函数形式）| groups[].includeDependenciesRecursively（语义近似）        |
 * | minify 默认 'esbuild'（快 terser 20-40 倍）  | minify 默认 'oxc'（快 terser 30-90 倍，'esbuild' 已弃用）  |
 * | terserOptions.compress.drop_console         | output.minify.compress.dropConsole（camelCase）            |
 * | terserOptions.compress.drop_debugger        | output.minify.compress.dropDebugger（camelCase）           |
 * | terserOptions.format.comments               | output.comments（Vite 按 build.minify 自动推导，无需手写）  |
 * | output.entryFileNames / chunkFileNames / assetFileNames | 同名配置，迁至 rolldownOptions.output 下           |
 *
 * 补充：新版注释策略无需迁移 format.comments —— build.minify 为 'oxc' 时 Vite 已把
 *       output.comments 的 jsdoc/legal/annotation 一并关闭（lib 模式且 format 为 'es' 时 annotation 例外）；
 *       若需单独保留 license 注释，用 output.minify.codegen.legalComments
 *       （'none' | 'inline' | 'eof' | 'external'）指定。
 */
import type { BuildOptions } from 'vite'

export function createOldBuildConfig(isBuild: boolean): BuildOptions {
  return {
    /*
      minify:
      设置为 false 可以禁用最小化混淆，或是用来指定使用哪种混淆器。
      默认为 'esbuild'，它比 terser 快 20-40 倍，压缩率只差 1%-2%。
      注意，在 lib 模式下使用 'es' 时，build.minify 选项不会缩减空格，因为会移除掉 pure 标注，导致破坏 tree-shaking。
      当设置为 'terser' 时必须先安装 Terser。（pnpm i terser -D）
    */
    minify: 'terser', // 类型：boolean | 'terser' | 'esbuild'，客户端构建默认为 'esbuild'，SSR 构建默认为 false；设为 'terser' 后 terserOptions 才生效
    terserOptions: {
      // compress 负责移除 console / debugger 调用（注释移除由下方 format.comments 控制）
      compress: {
        /* drop_console 默认 false：传 true 会丢弃所有 console.* 调用；
          若只想丢弃 console.info 等特定调用、或需保留参数求值副作用，改用 pure_funcs */
        /**
         * 如果在调试控制台中打印了某个对象，则调试控制台就持有了对该对象的引用，该对象就无法被回收了，会导致内存泄露
         * 经过验证，只有 devtools 打开时，console 打印才会引起内存泄漏的，如果不打开控制台，console 是不会引起内存变化的。
         */
        drop_console: isBuild, // 生产环境时移除 console
        drop_debugger: isBuild // terser 默认 true，这里按 isBuild 显式控制
      },
      format: {
        comments: !isBuild // 开发环境保留注释，生产环境删除注释（terser 语义：true=保留注释，与 drop_console 相反，故取反）
      }
    },
    // 把依赖按组分块（Vite 7 使用 Rollup，通过 rollupOptions.output.manualChunks 配置）
    rollupOptions: {
      output: {
        // 打包优化，将不常变动的第三方依赖包拆到独立分包中，这样每次打包时这些包保持不变，从而实现缓存
        // 与 config-new.ts 的 codeSplitting.groups 保持一致：只按「框架/工具」职责分组，其余依赖交给引用图
        // （不做 node_modules 兜底合并，否则会把仅懒加载路由用到的库固定成首屏预加载包）
        // 与 Rolldown 的 codeSplitting.groups 差异：两者命中模块后都会把静态依赖递归并入本 chunk
        // （已被其他手动分组捕获的除外）；Rollup 没有 priority / entriesAware，也不能按 maxSize 主动切分大 chunk
        // （仅有 experimentalMinChunkSize 合并过小的 chunk）；Rolldown 则可按 priority 从其他组抢模块，
        // 并用 minSize / maxSize / entriesAware 再细分
        // 参数 id：Rollup 传入的模块标识，通常为解析后的绝对路径（如 /path/node_modules/react/index.js）
        // 返回值为 chunk 名，即把该模块归入对应分包；返回 undefined 表示不指定，交由 Rollup 按引用图默认拆包
        manualChunks: (id) => {
          if (!/[\\/]node_modules[\\/]/.test(id)) {
            return undefined
          }
          if (/[\\/]node_modules[\\/](?:react|react-dom|react-router|react-router-dom|zustand)[\\/]/.test(id)) {
            return 'react-vendor'
          }
          if (/[\\/]node_modules[\\/](?:antd|@ant-design)[\\/]/.test(id)) {
            return 'antd-vendor'
          }
          if (/[\\/]node_modules[\\/](?:axios|lodash-es|qs|date-fns)[\\/]/.test(id)) {
            return 'utils-vendor'
          }
          return undefined
        }
        // 【可选：按依赖细化分组】当某类依赖需要独立缓存分包时，可将上方函数形式替换为下方对象形式
        // （对象形式仅 Rollup 支持；Vite 8 / Rolldown 需改用 config-new.ts 的 codeSplitting.groups）：
        // manualChunks: {
        //   'react-vendor': ['react', 'react-dom', 'react-router-dom', 'zustand'],
        //   'antd-vendor': ['antd'],
        //   'utils-vendor': ['axios', 'lodash-es', 'qs', 'date-fns']
        // }
        // 注：两种形式默认都会把命中模块的静态依赖递归并入该 chunk（已被其他分组捕获的除外）；
        // 若只想按命中模块精确分包，函数形式可配合 output.onlyExplicitManualChunks: true（对象形式无此开关）
        // 如需按页面/视图手动分组，使用对象形式（注意：路径须替换为项目实际视图文件，
        // 当前 src/views 下仅有 HomeView.tsx、exception/，下方示例的 UserDetails 等文件并不存在）：
        // manualChunks: { // 代码分割
        //   'group-user': [ // 将以下相对路径指向的文件及其静态依赖打包到名为 group-user 的代码块中
        //     './src/views/UserDetails',
        //     './src/views/UserDashboard',
        //     './src/views/UserProfileEdit'
        //   ]
        // },
      }
    }
    // 静态资源分类打包配置 https://vite.dev/config/build-options#build-rollupoptions
    // 如需启用请合并至上方 rollupOptions.output（与上方 rollupOptions 同层级配置，不可重复声明）：
    // rollupOptions: {
    //   output: {
    //     entryFileNames: `js/[name]-[hash].js`, // 入口文件输出配置
    //     chunkFileNames: `js/[name]-[hash].js`, // 自定义命名代码分割中产生的 chunk
    //     assetFileNames: 'assets/[ext]/[name]-[hash].[ext]' // 静态资源分类打包
    //   }
    // }
  }
}
