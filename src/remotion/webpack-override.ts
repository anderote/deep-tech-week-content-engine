import type { WebpackOverrideFn } from "@remotion/bundler";

// Our source uses ESM-style `.js` import suffixes that resolve to `.ts`/`.tsx`
// files at the filesystem level (standard TypeScript ESM convention). Webpack's
// default resolution doesn't know to try `.ts`/`.tsx` when a `.js` extension is
// requested, so we teach it to via `resolve.extensionAlias`.
export const webpackOverride: WebpackOverrideFn = (currentConfiguration) => {
  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      extensionAlias: {
        ...currentConfiguration.resolve?.extensionAlias,
        ".js": [".js", ".ts", ".tsx"],
      },
    },
  };
};
