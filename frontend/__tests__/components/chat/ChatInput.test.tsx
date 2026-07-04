import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ChatInput from "@/components/chat/ChatInput";

// Mock lucide-react icons
jest.mock("lucide-react", () => ({
  Send: (props: any) => React.createElement("svg", { "data-testid": "send-icon", ...props }),
  Loader2: (props: any) => React.createElement("svg", { "data-testid": "loader-icon", ...props }),
  Clock: (props: any) => React.createElement("svg", { "data-testid": "clock-icon", ...props }),
}));

describe("ChatInput", () => {
  const defaultProps = {
    onSubmit: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the textarea and send button", () => {
    render(<ChatInput {...defaultProps} />);
    expect(screen.getByPlaceholderText("Ask a question about your database...")).toBeInTheDocument();
    expect(screen.getByLabelText("Send message")).toBeInTheDocument();
  });

  it("send button is disabled when input is empty", () => {
    render(<ChatInput {...defaultProps} />);
    const button = screen.getByLabelText("Send message");
    expect(button).toBeDisabled();
  });

  it("send button is enabled when text is entered", async () => {
    render(<ChatInput {...defaultProps} />);
    const textarea = screen.getByPlaceholderText("Ask a question about your database...");
    await userEvent.type(textarea, "Show all users");
    const button = screen.getByLabelText("Send message");
    expect(button).not.toBeDisabled();
  });

  it("calls onSubmit when send button is clicked", async () => {
    const onSubmit = jest.fn();
    render(<ChatInput onSubmit={onSubmit} />);
    const textarea = screen.getByPlaceholderText("Ask a question about your database...");
    await userEvent.type(textarea, "Show all users");
    const button = screen.getByLabelText("Send message");
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledWith("Show all users");
  });

  it("calls onSubmit when Ctrl+Enter is pressed", async () => {
    const onSubmit = jest.fn();
    render(<ChatInput onSubmit={onSubmit} />);
    const textarea = screen.getByPlaceholderText("Ask a question about your database...");
    await userEvent.type(textarea, "Show all users");
    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledWith("Show all users");
  });

  it("clears input after successful submit", async () => {
    render(<ChatInput {...defaultProps} />);
    const textarea = screen.getByPlaceholderText("Ask a question about your database...") as HTMLTextAreaElement;
    await userEvent.type(textarea, "Test query");
    fireEvent.click(screen.getByLabelText("Send message"));
    expect(textarea.value).toBe("");
  });

  it("shows cooldown timer when rateLimitSeconds > 0", () => {
    render(<ChatInput {...defaultProps} rateLimitSeconds={30} />);
    expect(screen.getByText("30s")).toBeInTheDocument();
    expect(screen.getByTestId("clock-icon")).toBeInTheDocument();
  });

  it("disables textarea when cooldown is active", () => {
    render(<ChatInput {...defaultProps} rateLimitSeconds={30} />);
    const textarea = screen.getByPlaceholderText(/Rate limited/);
    expect(textarea).toBeDisabled();
  });

  it("shows character counter", async () => {
    render(<ChatInput {...defaultProps} />);
    // Initial state: 0/500
    expect(screen.getByText("0/500")).toBeInTheDocument();
  });

  it("updates character counter as user types", async () => {
    render(<ChatInput {...defaultProps} />);
    const textarea = screen.getByPlaceholderText("Ask a question about your database...");
    await userEvent.type(textarea, "Hello");
    expect(screen.getByText("5/500")).toBeInTheDocument();
  });

  it("does not allow typing beyond 500 characters", async () => {
    render(<ChatInput {...defaultProps} />);
    const textarea = screen.getByPlaceholderText("Ask a question about your database...") as HTMLTextAreaElement;
    const longText = "a".repeat(501);
    // Simulate by firing change events — the component truncates at 500
    fireEvent.change(textarea, { target: { value: longText } });
    // The component's onChange checks length <= 500 and rejects if over
    expect(textarea.value.length).toBeLessThanOrEqual(500);
  });

  it("is disabled when disabled prop is true", () => {
    render(<ChatInput {...defaultProps} disabled />);
    const textarea = screen.getByPlaceholderText("Ask a question about your database...");
    expect(textarea).toBeDisabled();
  });
});
