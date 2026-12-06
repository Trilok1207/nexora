import assert from "node:assert/strict";
import test from "node:test";
import { initials, parseList, slugify, timeAgo } from "../src/lib/utils.ts";

test("slugify produces stable url fragments", () => {
  assert.equal(slugify("Atlas RAG Engine"), "atlas-rag-engine");
  assert.equal(slugify("  Design Systems — v2!  "), "design-systems-v2");
  assert.equal(slugify("Lumen & Co."), "lumen-co");
});

test("parseList accepts JSON, comma lists and arrays", () => {
  assert.deepEqual(parseList('["python","rag"]'), ["python", "rag"]);
  assert.deepEqual(parseList("python, rag,,postgresql"), ["python", "rag", "postgresql"]);
  assert.deepEqual(parseList(["a", "b"]), ["a", "b"]);
  assert.deepEqual(parseList(""), []);
  assert.deepEqual(parseList(null), []);
});

test("initials handles one or many names", () => {
  assert.equal(initials("Aarav Mehta"), "AM");
  assert.equal(initials("Priya"), "P");
  assert.equal(initials("Maya Chen Wei"), "MC");
});

test("timeAgo renders relative timestamps", () => {
  assert.equal(timeAgo(new Date().toISOString()), "just now");
  const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  assert.match(timeAgo(twoHoursAgo), /hour/);
});
