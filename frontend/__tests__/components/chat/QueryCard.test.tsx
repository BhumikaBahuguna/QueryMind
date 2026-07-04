import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import QueryCard from "@/components/chat/QueryCard";

// Mock Toast context
jest.mock("@/components/ui/Toast", () => ({
  useToast: () => ({
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  }),
}));

// Mock Tooltip to just render children
jest.mock("@/components/ui/Tooltip", () => {
  return function MockTooltip({ children }: { children: React.ReactNode }) {
    return React.createElement("div", null, children);
  };
});

const defaultProps = {
  alternatives: [
    { sql: "SELECT * FROM users", explanation: "Gets all users" },
  ],
  riskLevel: "safe" as const,
  onExecute: jest.fn(),
};

describe("QueryCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the SQL in the Monaco editor mock", () => {
    render(<QueryCard {...defaultProps} />);
    expect(screen.getByTestId("monaco-editor")).toHaveTextContent("SELECT * FROM users");
  });

  it("renders the risk badge", () => {
    render(<QueryCard {...defaultProps} />);
    expect(screen.getByText("safe")).toBeInTheDocument();
  });

  it("renders dangerous risk badge", () => {
    render(<QueryCard {...defaultProps} riskLevel="dangerous" />);
    expect(screen.getByText("dangerous")).toBeInTheDocument();
  });

  it("renders statement type badge when provided", () => {
    render(<QueryCard {...defaultProps} statementType="SELECT" />);
    expect(screen.getByText("SELECT")).toBeInTheDocument();
  });

  it("renders explanation text", () => {
    render(<QueryCard {...defaultProps} />);
    expect(screen.getByText("Gets all users")).toBeInTheDocument();
  });

  it("shows query alternative tabs when multiple alternatives", () => {
    const props = {
      ...defaultProps,
      alternatives: [
        { sql: "SELECT * FROM users", explanation: "Gets all users" },
        { sql: "SELECT id, name FROM users", explanation: "Gets user names" },
      ],
    };
    render(<QueryCard {...props} />);
    // Tab buttons are rendered with "Query 1", "Query 2" text
    const tabs = screen.getAllByRole("button").filter(b => b.textContent?.match(/Query \d/));
    expect(tabs.length).toBe(2);
  });

  it("switches SQL content when clicking alternative tabs", () => {
    const props = {
      ...defaultProps,
      alternatives: [
        { sql: "SELECT * FROM users", explanation: "First query" },
        { sql: "SELECT id FROM users", explanation: "Second query" },
      ],
    };
    render(<QueryCard {...props} />);

    // Initially shows first query
    const editor = screen.getByTestId("monaco-editor");
    expect(editor).toHaveTextContent("SELECT * FROM users");

    // Click Query 2 tab button
    const tabs = screen.getAllByRole("button").filter(b => b.textContent?.match(/Query \d/));
    fireEvent.click(tabs[1]);
    expect(screen.getByTestId("monaco-editor")).toHaveTextContent("SELECT id FROM users");
  });

  it("calls onExecute when Run Query is clicked for safe query", () => {
    const onExecute = jest.fn();
    render(<QueryCard {...defaultProps} onExecute={onExecute} />);
    fireEvent.click(screen.getByText("Run Query"));
    expect(onExecute).toHaveBeenCalledWith("SELECT * FROM users");
  });

  it("calls onDangerConfirm instead of onExecute for dangerous queries", () => {
    const onExecute = jest.fn();
    const onDangerConfirm = jest.fn();
    render(
      <QueryCard
        {...defaultProps}
        riskLevel="dangerous"
        onExecute={onExecute}
        onDangerConfirm={onDangerConfirm}
      />
    );
    // The dangerous button has different text
    const runButton = screen.getByText("Run Query (Dangerous)");
    fireEvent.click(runButton);
    expect(onDangerConfirm).toHaveBeenCalledWith("SELECT * FROM users");
    expect(onExecute).not.toHaveBeenCalled();
  });

  it("shows executing state with spinner", () => {
    render(<QueryCard {...defaultProps} executing />);
    expect(screen.getByText("Executing...")).toBeInTheDocument();
  });
});
