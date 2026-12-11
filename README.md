# web-react

_基于 `react@^19.3.1` + `typescript@^6.0.3` + `vite@^8.4.2` + `sass/less` 开发的模板项目_

## References

- [React 文档](https://react.dev/)
- [Ant Design 5](https://ant.design/components/overview-cn)
- [React Router 7](https://reactrouter.com/)
- [Zustand](https://zustand.docs.pmnd.rs/)

## Features

- 支持配置是否允许指定 `modules` 在生产环境中使用 `CDN` 引入
- 支持设置打包构建时是否启用 `gzip` 压缩或 `brotli` 压缩
- 支持构建期把 `src/assets/images` 下的图片自动转成 `WebP`（`.env.production` 中一键开关；切旧构建配置需把 `vite-imagetools` 降到 `v10.x`）
- 开箱即用，不墨迹

## Requirements

- Node `^22.12.0 || >=24.0.0`
- pnpm `>=11`

## Project Setup

```sh
pnpm install
```

## Compile and Hot-Reload for Development

```sh
pnpm dev
```

## Format Files

```sh
pnpm format
```

## Clean, Compile, Minify and Generate Runtime Config for Production

```sh
pnpm build
```

## Preview on Local Host

```sh
pnpm preview
```

## Dependency Analysis

```sh
pnpm analyze
```

## Lint with [ESLint](https://eslint.org/)

```sh
pnpm lint
```

## Type Check

```sh
pnpm type-check
```

## Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
pnpm test
```

Use `pnpm test:watch` for watch mode. Test files live in `tests/**/*.spec.ts`.

## Run All Checks

Lint, format and type checks in one pass:

```sh
pnpm check
```
