import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ShortenForm } from "../features/links/components/ShortenForm";
import { QRCodeDisplay } from "../features/qr/components/QRCodeDisplay";
import { AnalyticsDashboard } from "../features/analytics/components/AnalyticsDashboard";

// Mock Convex React client hooks
const mockCreateMutation = vi.fn().mockResolvedValue({
  slug: "xyz789",
  shortUrl: "/r/xyz789",
  originalUrl: "https://example.com/target",
});

vi.mock("convex/react", () => ({
  useMutation: () => mockCreateMutation,
  useQuery: (queryApi: any, args: any) => {
    // Mock availability checks
    if (args && args.slug === "taken-slug") {
      return { available: false, reason: "Slug already exists" };
    }
    if (args && args.slug === "free-slug") {
      return { available: true };
    }
    // Mock analytics stats
    return {
      totalClicks: 120,
      uniqueClicks: 85,
      clicksToday: 15,
      clicksThisWeek: 50,
      clicksThisMonth: 120,
      clicksOverTime: [{ date: "2026-06-04", clicks: 15 }],
      referrers: [{ name: "google.com", value: 70 }, { name: "twitter.com", value: 30 }],
      devices: [{ name: "desktop", value: 80 }, { name: "mobile", value: 40 }],
      browsers: [{ name: "chrome", value: 90 }, { name: "safari", value: 30 }],
      operatingSystems: [{ name: "macos", value: 90 }, { name: "ios", value: 30 }],
      countries: [{ name: "United States", value: 80 }, { name: "United Kingdom", value: 40 }],
      cities: [{ name: "New York", value: 50 }, { name: "London", value: 30 }],
    };
  },
}));

// Mock Clerk auth hooks
vi.mock("@clerk/clerk-react", () => ({
  useUser: () => ({
    isLoaded: true,
    isSignedIn: true,
    user: { id: "user_abc123", firstName: "Test", primaryEmailAddress: { emailAddress: "test@example.com" } },
  }),
  SignInButton: ({ children }: any) => <div data-testid="signin-btn">{children}</div>,
  SignUpButton: ({ children }: any) => <div data-testid="signup-btn">{children}</div>,
  UserButton: () => <div data-testid="user-btn" />,
}));

// Mock Recharts to avoid SVG size rendering warnings in jsdom
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: any) => <div style={{ width: 400, height: 300 }}>{children}</div>,
  };
});

describe("React Components Testing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("ShortenForm Component", () => {
    it("should render shortening form fields", () => {
      render(<ShortenForm onSuccess={() => {}} />);
      expect(screen.getByPlaceholderText(/example.com\/some/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/my-campaign/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /shorten url/i })).toBeInTheDocument();
    });

    it("should show validation error on empty or malformed URL", async () => {
      render(<ShortenForm onSuccess={() => {}} />);
      const submitBtn = screen.getByRole("button", { name: /shorten url/i });
      
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText(/please enter a valid url/i)).toBeInTheDocument();
      });
    });

    it("should submit the form successfully when valid URL is entered", async () => {
      const successSpy = vi.fn();
      render(<ShortenForm onSuccess={successSpy} />);
      
      const urlInput = screen.getByPlaceholderText(/example.com\/some/i);
      fireEvent.change(urlInput, { target: { value: "https://example.com/valid-path" } });

      const submitBtn = screen.getByRole("button", { name: /shorten url/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(mockCreateMutation).toHaveBeenCalled();
        expect(successSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            slug: "xyz789",
            originalUrl: "https://example.com/target",
          })
        );
      });
    });
  });

  describe("QRCodeDisplay Component", () => {
    it("should render QR Code canvas and vector containers", () => {
      render(<QRCodeDisplay shortUrl="https://scissor.link/r/abc123" slug="abc123" />);
      expect(screen.getByText(/https:\/\/scissor.link\/r\/abc123/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /download png/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /download svg/i })).toBeInTheDocument();
    });

    it("should show logo upload input block", () => {
      render(<QRCodeDisplay shortUrl="https://scissor.link/r/abc123" slug="abc123" />);
      expect(screen.getByText(/upload custom branding/i)).toBeInTheDocument();
    });
  });

  describe("AnalyticsDashboard Component", () => {
    it("should render real-time analytics metric cards", () => {
      render(<AnalyticsDashboard linkId="link_123" />);
      expect(screen.getByText("Total Clicks")).toBeInTheDocument();
      expect(screen.getByText("Unique Visitors")).toBeInTheDocument();
      
      // Match the values mocked above
      expect(screen.getAllByText("120")[0]).toBeInTheDocument();
      expect(screen.getAllByText("85")[0]).toBeInTheDocument();
      expect(screen.getAllByText("15")[0]).toBeInTheDocument();
    });

    it("should display charts section title headers", () => {
      render(<AnalyticsDashboard linkId="link_123" />);
      expect(screen.getByText("Clicks Over Time")).toBeInTheDocument();
      expect(screen.getByText("Referrer Domains")).toBeInTheDocument();
      expect(screen.getByText("Geographic Distribution")).toBeInTheDocument();
    });
  });
});
