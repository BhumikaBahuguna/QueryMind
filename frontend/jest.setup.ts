import "@testing-library/jest-dom";
import React from "react";

// Mock Monaco Editor globally to prevent web worker crashes in jsdom
jest.mock("@monaco-editor/react", () => {
  const MockMonaco = ({ value }: { value: string }) => {
    return React.createElement("pre", { "data-testid": "monaco-editor" }, value);
  };
  MockMonaco.displayName = "MockMonaco";
  return { __esModule: true, default: MockMonaco };
});

// Mock next/navigation
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => "/",
}));

// Mock next/dynamic to render the component synchronously (not lazily)
jest.mock("next/dynamic", () => {
  return (importFn: () => Promise<any>, _opts?: any) => {
    // Resolve the import synchronously for testing
    let Component: any = null;
    importFn().then((mod: any) => {
      Component = mod.default || mod;
    });
    // Return a wrapper that renders the resolved component
    const DynamicWrapper = (props: any) => {
      if (!Component) return null;
      return React.createElement(Component, props);
    };
    DynamicWrapper.displayName = "DynamicWrapper";
    return DynamicWrapper;
  };
});
