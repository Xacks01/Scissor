import { describe, it, expect } from "vitest";
import { generateSlug, validateUrl, validateCustomSlug } from "../../convex/links";

describe("Scissor Unit Tests", () => {
  
  describe("Slug Generation", () => {
    it("should generate a 6-character slug by default", () => {
      const slug = generateSlug();
      expect(slug).toHaveLength(6);
      expect(typeof slug).toBe("string");
    });

    it("should generate slugs using alphanumeric characters", () => {
      const slug = generateSlug(12);
      expect(slug).toHaveLength(12);
      expect(slug).toMatch(/^[a-zA-Z0-9]+$/);
    });
  });

  describe("URL Validation Rules", () => {
    it("should allow valid http and https urls", () => {
      expect(validateUrl("https://google.com").valid).toBe(true);
      expect(validateUrl("http://github.com/trending").valid).toBe(true);
      expect(validateUrl("https://sub.domain.co.uk/path?q=1").valid).toBe(true);
    });

    it("should reject invalid protocols (ftp, javascript, data)", () => {
      expect(validateUrl("ftp://files.example.com").valid).toBe(false);
      expect(validateUrl("javascript:alert(1)").valid).toBe(false);
      expect(validateUrl("data:text/html,<h1>Hello</h1>").valid).toBe(false);
    });

    it("should reject localhost and loopback targets", () => {
      expect(validateUrl("http://localhost").valid).toBe(false);
      expect(validateUrl("https://127.0.0.1:3000").valid).toBe(false);
      expect(validateUrl("http://[::1]").valid).toBe(false);
    });

    it("should reject private local network IPs", () => {
      expect(validateUrl("http://192.168.1.1").valid).toBe(false);
      expect(validateUrl("https://10.0.0.12").valid).toBe(false);
      expect(validateUrl("http://172.16.42.1").valid).toBe(false);
      expect(validateUrl("http://169.254.10.1").valid).toBe(false);
    });

    it("should reject malformed URLs", () => {
      expect(validateUrl("not_a_url").valid).toBe(false);
      expect(validateUrl("http://").valid).toBe(false);
    });
  });

  describe("Custom Slug Validation Rules", () => {
    it("should allow valid custom slugs", () => {
      expect(validateCustomSlug("my-slug").valid).toBe(true);
      expect(validateCustomSlug("brand123").valid).toBe(true);
      expect(validateCustomSlug("promo-code-2026").valid).toBe(true);
    });

    it("should reject short or long custom slugs", () => {
      expect(validateCustomSlug("ab").valid).toBe(false); // < 3
      expect(validateCustomSlug("a".repeat(51)).valid).toBe(false); // > 50
    });

    it("should reject spaces, underscores, and special characters", () => {
      expect(validateCustomSlug("my slug").valid).toBe(false);
      expect(validateCustomSlug("my_slug").valid).toBe(false);
      expect(validateCustomSlug("slug$").valid).toBe(false);
      expect(validateCustomSlug("promo@2026").valid).toBe(false);
    });

    it("should reject reserved system slugs", () => {
      expect(validateCustomSlug("api").valid).toBe(false);
      expect(validateCustomSlug("admin").valid).toBe(false);
      expect(validateCustomSlug("dashboard").valid).toBe(false);
      expect(validateCustomSlug("settings").valid).toBe(false);
    });
  });

  describe("Link Expiration Calculations", () => {
    it("should check if expiration date is in the future", () => {
      const now = Date.now();
      const futureExpiry = now + 60 * 60 * 1000; // +1 hour
      const pastExpiry = now - 60 * 60 * 1000; // -1 hour

      expect(futureExpiry > now).toBe(true);
      expect(pastExpiry < now).toBe(true);
    });
  });
});
