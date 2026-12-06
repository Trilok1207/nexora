import assert from "node:assert/strict";
import test from "node:test";
import { loginSchema, postSchema, registerSchema, skillSchema } from "../src/lib/validation.ts";

test("registration rejects weak passwords", () => {
  const result = registerSchema.safeParse({
    name: "Aarav Mehta",
    email: "aarav@example.com",
    password: "short",
    acceptTerms: "on",
  });
  assert.equal(result.success, false);
});

test("registration rejects a password without a digit", () => {
  const result = registerSchema.safeParse({
    name: "Aarav Mehta",
    email: "aarav@example.com",
    password: "onlylettershere",
    acceptTerms: "on",
  });
  assert.equal(result.success, false);
});

test("registration normalises email casing and requires terms", () => {
  const result = registerSchema.safeParse({
    name: "Aarav Mehta",
    email: "AARAV@Example.COM",
    password: "NexoraDemo123",
    acceptTerms: "on",
  });
  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.email, "aarav@example.com");

  const missingTerms = registerSchema.safeParse({
    name: "Aarav Mehta",
    email: "aarav@example.com",
    password: "NexoraDemo123",
  });
  assert.equal(missingTerms.success, false);
});

test("login accepts any non-empty password so the hash decides", () => {
  assert.equal(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success, true);
  assert.equal(loginSchema.safeParse({ email: "a@b.com", password: "" }).success, false);
});

test("post schema blocks javascript: scheme in links", () => {
  const result = postSchema.safeParse({
    body: "Hello network",
    kind: "link",
    linkUrl: "javascript:alert(1)",
  });
  assert.equal(result.success, false);
});

test("post schema accepts a normal https link", () => {
  const result = postSchema.safeParse({
    body: "Hello network",
    kind: "link",
    linkUrl: "https://example.com",
  });
  assert.equal(result.success, true);
});

test("skill level is coerced and bounded", () => {
  const result = skillSchema.safeParse({ name: "Rust", level: "9" });
  assert.equal(result.success, false);
  const ok = skillSchema.safeParse({ name: "Rust", level: "4" });
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.level, 4);
});
