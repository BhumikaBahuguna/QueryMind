import React from "react";
import { render, screen } from "@testing-library/react";
import Badge from "@/components/ui/Badge";

describe("Badge", () => {
  it("renders with children text", () => {
    render(<Badge>safe</Badge>);
    expect(screen.getByText("safe")).toBeInTheDocument();
  });

  it("renders success variant", () => {
    render(<Badge variant="success">success</Badge>);
    const badge = screen.getByText("success");
    expect(badge.className).toContain("success");
  });

  it("renders danger variant", () => {
    render(<Badge variant="danger">danger</Badge>);
    const badge = screen.getByText("danger");
    expect(badge.className).toContain("danger");
  });

  it("renders warning variant", () => {
    render(<Badge variant="warning">warning</Badge>);
    const badge = screen.getByText("warning");
    expect(badge.className).toContain("warning");
  });

  it("renders critical variant with pulse animation", () => {
    render(<Badge variant="critical">critical</Badge>);
    const badge = screen.getByText("critical");
    expect(badge.className).toContain("pulse");
  });

  it("renders neutral variant", () => {
    render(<Badge variant="neutral">SELECT</Badge>);
    const badge = screen.getByText("SELECT");
    expect(badge).toBeInTheDocument();
  });

  it("renders dot indicator when dot prop is true", () => {
    const { container } = render(<Badge dot>active</Badge>);
    // Dot is a span with rounded-full class inside the badge
    const dots = container.querySelectorAll(".rounded-full");
    expect(dots.length).toBeGreaterThan(0);
  });

  it("renders small size", () => {
    render(<Badge size="sm">small</Badge>);
    const badge = screen.getByText("small");
    expect(badge.className).toContain("text-[10px]");
  });

  it("renders medium size", () => {
    render(<Badge size="md">medium</Badge>);
    const badge = screen.getByText("medium");
    expect(badge.className).toContain("text-xs");
  });
});
