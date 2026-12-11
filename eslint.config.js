import js from '@eslint/js' // ESLint 官方推荐的 JavaScript 基础规则
import globals from 'globals' // 提供浏览器等环境的全局变量定义
import react from 'eslint-plugin-react' // React / JSX 规则（jsx-key、no-unknown-property 等）
import reactHooks from 'eslint-plugin-react-hooks' // React Hooks 规则（rules-of-hooks / exhaustive-deps 等）
import reactRefresh from 'eslint-plugin-react-refresh' // React Fast Refresh 相关约束
import tseslint from 'typescript-eslint' // 为 TypeScript 提供开箱即用的 ESLint 规则
import eslintConfigPrettier from 'eslint-config-prettier' // 解决 ESLint 和 Prettier 的规则冲突

export default tseslint.config(
  {
    name: 'app/files-to-ignore',
    // public/ 下只有 app.config.js 占位文件，构建时由 postBuild 覆盖，无需检查
    ignores: ['**/dist/**', '**/dist-ssr/**', '**/coverage/**', 'public/**']
  },

  {
    name: 'app/files-to-lint',
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser
    },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh
    },
    settings: {
      react: { version: 'detect' }
    },
    rules: {
      // JSX 结构类规则：jsx-key 拦截列表漏 key，jsx-runtime 适配 React 17+ 的自动 JSX 运行时
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      // 类型由 TypeScript 保证，无需运行时 prop-types
      'react/prop-types': 'off',
      // 推荐集未覆盖但属真实缺陷：用 index 作 key、组件定义在渲染函数内
      'react/no-array-index-key': 'warn',
      'react/no-unstable-nested-components': 'warn',
      ...reactHooks.configs.flat.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // 添加自定义规则
      // any 不中断检查（存量 http 层仍有使用），但保持可见以约束新增代码
      '@typescript-eslint/no-explicit-any': 'warn',
      // tsconfig 的 noUnusedLocals 为 false，本规则是未使用变量/导入的唯一兜底；以 _ 开头的参数表示有意保留
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // 保留短路与三元写法（http 层惯用 `cond && fn()`），只拦截真正无副作用的表达式
      '@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }]
    }
  },

  // 纯 JS 文件（eslint/commitlint 等配置与后续新增的 .js 源码）：基础推荐规则 + 浏览器/Node 全局变量
  {
    name: 'app/js',
    files: ['**/*.{js,mjs,cjs}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node }
    },
    rules: {
      ...js.configs.recommended.rules,
      // 以 _ 开头的参数表示有意保留
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // 保留短路与三元写法，只拦截真正无副作用的表达式
      'no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }]
    }
  },

  eslintConfigPrettier // 关闭所有与 Prettier 冲突的 ESLint 规则 (必须放在后面，确保正确覆盖冲突规则，否则无效)
)
