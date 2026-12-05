/**
 * Compiles draft TSX components in the browser with sucrase (typescript + jsx (classic React) +
 * imports) and evaluates them with a `require` shim that only offers the modules drafts may
 * import (specs/preview-kit.md).
 */
import React from "react";
import { transform } from "sucrase";
import * as reactFontAwesome from "@fortawesome/react-fontawesome";
import * as solidIcons from "@fortawesome/free-solid-svg-icons";
import * as fontAwesomeUtils from "~/utils/fontAwesome";
import siteComponents from "virtual:site-components";

const SITE_COMPONENT_PREFIX = "~/app/components/";

/** The modules a draft component may import, by import specifier. */
function allowedModule(specifier: string): unknown {
  switch (specifier) {
    case "react":
      return React;
    case "@fortawesome/react-fontawesome":
      return reactFontAwesome;
    case "@fortawesome/free-solid-svg-icons":
      return solidIcons;
    case "~/utils/fontAwesome":
      return fontAwesomeUtils;
  }
  if (specifier.startsWith(SITE_COMPONENT_PREFIX)) {
    const name = specifier
      .slice(SITE_COMPONENT_PREFIX.length)
      .replace(/\.tsx?$/, "");
    const mod = siteComponents[name];
    if (mod) return mod;
  }
  throw new Error(
    `Cannot import "${specifier}": draft components may import only react, ` +
      `@fortawesome/react-fontawesome, @fortawesome/free-solid-svg-icons, ~/utils/fontAwesome ` +
      `and ~/app/components/*.`,
  );
}

/**
 * sucrase's imports transform reads default imports through `_interopRequireDefault`, which uses
 * `.default` only when `__esModule` is set. Bundled ES module namespaces (site components, icon
 * modules) get the flag so `import Card from "~/app/components/Card"` yields their default export.
 * React stays the CommonJS object, so `import React from "react"` yields React itself.
 */
function asCommonJs(mod: unknown): unknown {
  if (mod === React) return React;
  if (mod !== null && typeof mod === "object")
    return { ...mod, __esModule: true };
  return mod;
}

/** Picks the component a draft module exports: `default`, else its only function export. */
function pickComponent(exports: Record<string, unknown>): React.ComponentType {
  const candidate = exports.default;
  if (
    typeof candidate === "function" ||
    (typeof candidate === "object" && candidate !== null)
  ) {
    return candidate as React.ComponentType;
  }
  const functions = Object.entries(exports).filter(
    ([key, v]) => key !== "__esModule" && typeof v === "function",
  );
  if (functions.length === 1 && functions[0])
    return functions[0][1] as React.ComponentType;
  throw new Error(
    "Draft component must have a default export, or exactly one exported function component.",
  );
}

/** Compiles one draft TSX module and returns its component. Throws on syntax or import errors. */
export function compileComponent(tsx: string): React.ComponentType {
  const { code } = transform(tsx, {
    transforms: ["typescript", "jsx", "imports"],
    jsxRuntime: "classic",
    production: true,
  });
  const module = { exports: {} as Record<string, unknown> };
  const requireShim = (specifier: string): unknown =>
    asCommonJs(allowedModule(specifier));
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- compiling drafts is the point
  const run = new Function("require", "module", "exports", "React", code) as (
    require: (specifier: string) => unknown,
    module: { exports: Record<string, unknown> },
    exports: Record<string, unknown>,
    react: typeof React,
  ) => void;
  run(requireShim, module, module.exports, React);
  return pickComponent(module.exports);
}
