import "../helpers/setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";

const { encrypt, decrypt, timingSafeEqual } = await import("../../src/utils/crypto.js");
const { parseAddress, parseAddressList, normalizeSubject, htmlToText, makeSnippet } = await import("../../src/utils/email.js");
const { buildMimeMessage } = await import("../../src/services/email/mime.js");
const { renderTemplate } = await import("../../src/services/campaigns/campaignService.js");

test("token encryption round-trips and detects tampering", () => {
  const secret = "ya29.a0-oauth-token";
  const sealed = encrypt(secret);
  assert.notEqual(sealed, secret);
  assert.equal(decrypt(sealed), secret);
  const [iv, tag, data] = sealed.split(".");
  const tampered = [iv, tag, Buffer.from("x" + Buffer.from(data, "base64").toString("latin1"), "latin1").toString("base64")].join(".");
  assert.throws(() => decrypt(tampered));
  assert.equal(encrypt(""), "");
});

test("timingSafeEqual", () => {
  assert.equal(timingSafeEqual("abc", "abc"), true);
  assert.equal(timingSafeEqual("abc", "abd"), false);
  assert.equal(timingSafeEqual("abc", "ab"), false);
});

test("address parsing", () => {
  assert.deepEqual(parseAddress('"Jane Doe" <Jane@Acme.io>'), { name: "Jane Doe", email: "jane@acme.io" });
  assert.deepEqual(parseAddress("bob@x.com"), { name: "", email: "bob@x.com" });
  assert.equal(parseAddressList('"Doe, Jane" <j@a.io>, b@b.com').length, 2);
});

test("subject normalization and text helpers", () => {
  assert.equal(normalizeSubject("Re: FW: Re: Pricing"), "pricing");
  assert.equal(htmlToText("<p>Hello&nbsp;<b>world</b></p><script>x()</script>"), "Hello world");
  assert.equal(makeSnippet("a".repeat(200)).length, 160);
});

test("MIME builder encodes subject and parts", () => {
  const mime = buildMimeMessage({ from: { name: "Sam", email: "s@x.com" }, to: [{ name: "", email: "t@y.com" }], subject: "Héllo", text: "Body" });
  assert.match(mime, /Subject: =\?UTF-8\?B\?/);
  assert.match(mime, /multipart\/alternative/);
  assert.match(mime, /To: t@y.com/);
});

test("campaign template rendering", () => {
  assert.equal(renderTemplate("Hi {{first_name}} at {{company}}{{unknown}}", { name: "Jane Doe", company: "Acme", email: "j@a.io" }), "Hi Jane at Acme");
});
