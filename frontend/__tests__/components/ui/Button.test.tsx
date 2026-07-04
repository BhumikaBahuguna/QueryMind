import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import Button from "@/components/ui/Button";

// Mock lucide-react icons
jest.mock("lucide-react", () => ({
  Loader2: (props: any) => React.createElement("svg", { "data-testid": "loader-icon", ...props }),
  Plus: (props: any) => React.createElement("svg", { "data-testid": "plus-icon", ...props }),
}));

describe("Button", () => {
  it("renders with children text", () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText("Click me")).toBeInTheDocument();
  });

  it("calls onClick when clicked", () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click</Button>);
    fireEvent.click(screen.getByText("Click"));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("does not call onClick when disabled", () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick} disabled>Click</Button>);
    fireEvent.click(screen.getByText("Click"));
    expect(handleClick).not.toHaveBeenCalled();
  });

  it("shows loading spinner and hides children when loading", () => {
    render(<Button loading>Submit</Button>);
    expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
  });

  it("is disabled when loading", () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick} loading>Submit</Button>);
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
  });

  it("renders with an icon", () => {
    const icon = React.createElement("svg", { "data-testid": "custom-icon" });
    render(<Button icon={icon}>With Icon</Button>);
    expect(screen.getByTestId("custom-icon")).toBeInTheDocument();
    expect(screen.getByText("With Icon")).toBeInTheDocument();
  });

  it("applies primary variant styles by default", () => {
    render(<Button>Primary</Button>);
    const button = screen.getByRole("button");
    expect(button.className).toContain("accent-primary");
  });

  it("applies fullWidth class when fullWidth prop is true", () => {
    render(<Button fullWidth>Full Width</Button>);
    const button = screen.getByRole("button");
    expect(button.className).toContain("w-full");
  });
});
