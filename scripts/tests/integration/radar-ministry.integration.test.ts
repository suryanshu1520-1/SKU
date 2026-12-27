import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { deriveMinistryDetailed } from "../../../server-lib/cron/ingest/classify.ts";

test("deriveMinistryDetailed: PRID 2325286 fixture yields pib_heading for Commerce & Industry", () => {
  const fixturePath = path.join(process.cwd(), "scripts", "tests", "fixtures", "pib", "2325286.html");
  assert.ok(fs.existsSync(fixturePath), `Fixture must exist at ${fixturePath}`);

  const html = fs.readFileSync(fixturePath, "utf-8");
  const $ = cheerio.load(html);
  const heading = $("#MinistryName, .MinistryNameSubhead").first().text().trim();

  assert.ok(heading.length > 0, "Heading must be extracted from fixture");
  assert.ok(heading.includes("वाणिज"), `Heading was: ${heading}`);

  const res = deriveMinistryDetailed("Body text without english clues", "Government of India", heading);
  assert.equal(res.ministry_source, "pib_heading");
  assert.equal(res.ministry, "Ministry of Commerce & Industry");
  assert.equal(res.slug, "ENT_MOCI");
});
