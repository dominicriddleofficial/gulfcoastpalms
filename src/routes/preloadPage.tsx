import { createElement, lazy, type Attributes, type ComponentProps, type ComponentType } from "react";

// Keep the HTML on screen while the first interactive route downloads.
export function preloadPage<Props extends object>(load: () => Promise<{ default: ComponentType<Props> }>) {
  let ready: ComponentType<Props> | undefined;
  let pending: ReturnType<typeof load> | undefined;
  function preload() {
    return pending ??= load().then(module => {
      ready = module.default;
      return module;
    }).catch(error => {
      pending = undefined;
      throw error;
    });
  }
  const Lazy = lazy(preload);
  return Object.assign((props: Props) => ready
    ? createElement(ready, props)
    : createElement(Lazy, props as Attributes & ComponentProps<typeof Lazy>), { preload });
}
