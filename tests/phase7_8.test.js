import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  hashClientIp,
  submitContactMessage,
  updateContactMessageStatus,
} from "../src/services/contact.service.js";
import { sendContactNotificationEmail } from "../src/services/email.service.js";
import {
  createSocialLink,
  updateSiteSettings,
} from "../src/services/settings.service.js";
import { contactSubmitSchema } from "../src/validators/contact.validator.js";
import {
  siteSettingsUpdateSchema,
  socialLinkPayloadSchema,
} from "../src/validators/settings.validator.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedSqlPath = path.resolve(
  __dirname,
  "../src/migrations/002_seed_defaults.sql"
);

test("002_seed_defaults.sql is valid and seeds all required default sections", async () => {
  const sql = await fs.readFile(seedSqlPath, "utf8");
  assert.match(sql, /INSERT INTO profile/i);
  assert.match(sql, /INSERT INTO site_settings/i);
  assert.match(sql, /INSERT INTO social_links/i);
  assert.match(sql, /INSERT INTO projects/i);
  assert.match(sql, /INSERT INTO project_images/i);
  assert.match(sql, /INSERT INTO skills/i);
  assert.match(sql, /INSERT INTO journey/i);
  assert.match(sql, /ON CONFLICT .* DO NOTHING/i);
});

test("Contact submission validates input, ignores honeypot spam, and hashes client IP", async () => {
  assert.throws(() =>
    contactSubmitSchema.parse({
      name: "Test",
      email: "bad-email",
      subject: "Hi",
      message: "Short",
    })
  );

  let dbCalled = false;
  const spamResult = await submitContactMessage(
    {
      name: "Bot",
      email: "bot@spam.example",
      subject: "Buy links",
      message: "Automated spam payload over ten chars",
      honeypot: "http://spam.example",
    },
    {
      dbQuery: async () => {
        dbCalled = true;
        return { rows: [] };
      },
    }
  );
  assert.equal(spamResult.ignored, true);
  assert.equal(dbCalled, false);

  const realResult = await submitContactMessage(
    {
      name: "Alex",
      email: "alex@example.com",
      subject: "Project Inquiry",
      message: "Would love to collaborate on a full-stack React + Node project.",
      honeypot: "",
    },
    {
      ip: "203.0.113.42",
      userAgent: "TestBrowser/1.0",
      notifyByEmail: async () => ({ sent: false, skipped: true }),
      dbQuery: async (_sql, params) => ({
        rows: [
          {
            id: "77777777-7777-4777-8777-777777777777",
            name: params[0],
            email: params[1],
            subject: params[2],
            message: params[3],
            status: "unread",
            ip_hash: params[4],
            user_agent: params[5],
            read_at: null,
            archived_at: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ],
      }),
    }
  );

  assert.equal(realResult.ignored, false);
  assert.equal(realResult.message.status, "unread");
  assert.equal(hashClientIp("203.0.113.42").length, 64);

  const markedRead = await updateContactMessageStatus(
    "77777777-7777-4777-8777-777777777777",
    "read",
    {
      dbQuery: async () => ({
        rows: [
          {
            id: "77777777-7777-4777-8777-777777777777",
            name: "Alex",
            email: "alex@example.com",
            subject: "Project Inquiry",
            message: "Message body",
            status: "read",
            read_at: new Date().toISOString(),
            archived_at: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ],
      }),
    }
  );
  assert.equal(markedRead.status, "read");
  assert.ok(markedRead.readAt);
});

test("Site settings and social links validators and services work cleanly", async () => {
  assert.throws(() =>
    socialLinkPayloadSchema.parse({
      platform: "github",
      label: "GitHub",
      url: "ftp://invalid.example",
    })
  );

  const validSettings = siteSettingsUpdateSchema.parse({
    siteTitle: "Tiruneh Getachew | Full-Stack Developer",
    metaDescription: "Portfolio",
    contactEmail: "tirunehg38@gmail.com",
    sectionVisibility: {
      hero: true,
      skills: true,
      projects: true,
      journey: true,
      resume: false,
      contact: true,
    },
  });

  const savedSettings = await updateSiteSettings(validSettings, {
    dbQuery: async (sql, params) => {
      if (sql.includes("SELECT * FROM site_settings")) {
        return { rows: [] };
      }
      return {
        rows: [
          {
            site_title: params[0],
            meta_description: params[1],
            og_image_url: params[2],
            footer_text: params[3],
            footer_subtext: params[4],
            contact_email: params[5],
            section_visibility: JSON.parse(params[6]),
            navigation_labels: JSON.parse(params[7]),
            section_meta: JSON.parse(params[8]),
            updated_at: new Date().toISOString(),
          },
        ],
      };
    },
  });

  assert.equal(savedSettings.sectionVisibility.resume, false);

  const link = await createSocialLink(
    {
      platform: "github",
      label: "GitHub",
      url: "https://github.com/tiruneh",
      placement: "footer",
    },
    {
      dbQuery: async (sql, params) => {
        if (sql.includes("MAX(display_order)")) return { rows: [{ max_order: 2 }] };
        return {
          rows: [
            {
              id: "88888888-8888-4888-8888-888888888888",
              platform: params[0],
              label: params[1],
              handle: params[2],
              url: params[3],
              icon_key: params[4],
              placement: params[5],
              display_order: params[6],
              is_visible: params[7],
            },
          ],
        };
      },
    }
  );
  assert.equal(link.displayOrder, 3);
  assert.equal(link.placement, "footer");
});

test("Security: Phase 7 admin routes block unauthenticated requests and helmet sets security headers", async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "test-secret-key-at-least-32-characters-long!";
  const app = createApp();

  const healthRes = await request(app).get("/api/health");
  assert.equal(healthRes.headers["x-content-type-options"], "nosniff");
  assert.equal(healthRes.headers["x-frame-options"], "SAMEORIGIN");

  for (const [method, url] of [
    ["get", "/api/admin/messages"],
    ["get", "/api/admin/settings"],
    ["post", "/api/admin/social-links"],
  ]) {
    const res = await request(app)[method](url);
    assert.equal(res.status, 401);
  }

  // Validation runs before DB on public contact submission
  const invalidContact = await request(app)
    .post("/api/public/contact")
    .send({ name: "", email: "bad", subject: "", message: "hi" });
  assert.equal(invalidContact.status, 400);
  assert.equal(invalidContact.body.error.code, "VALIDATION_ERROR");
});

test("Resend email notification formats payload cleanly and stays non-fatal on failure", async () => {
  let capturedRequest = null;
  const mockFetch = async (url, options) => {
    capturedRequest = { url, options };
    return {
      ok: true,
      json: async () => ({ id: "email_123" }),
    };
  };

  const result = await sendContactNotificationEmail(
    {
      name: "Alice <script>",
      email: "alice@example.com",
      subject: "Project Inquiry",
      message: "Hello <b>world</b>!",
    },
    {
      env: {
        isTest: false,
        resendApiKey: "re_test_key",
        resendFromEmail: "Portfolio <onboarding@resend.dev>",
        contactNotifyEmail: "owner@example.com",
      },
      fetchImpl: mockFetch,
    }
  );

  assert.equal(result.sent, true);
  assert.equal(result.id, "email_123");
  assert.equal(capturedRequest.url, "https://api.resend.com/emails");
  assert.equal(
    capturedRequest.options.headers.Authorization,
    "Bearer re_test_key"
  );
  const body = JSON.parse(capturedRequest.options.body);
  assert.deepEqual(body.to, ["owner@example.com"]);
  assert.equal(body.reply_to, "alice@example.com");
  assert.match(body.html, /Alice &lt;script&gt;/);
  assert.doesNotMatch(body.html, /<script>/);

  // If Resend fails, submitContactMessage still succeeds after DB insert
  const saved = await submitContactMessage(
    {
      name: "Bob",
      email: "bob@example.com",
      subject: "Hello there",
      message: "Testing non-fatal email notification fallback.",
      honeypot: "",
    },
    {
      dbQuery: async (_sql, params) => ({
        rows: [
          {
            id: "99999999-9999-4999-8999-999999999999",
            name: params[0],
            email: params[1],
            subject: params[2],
            message: params[3],
            status: "unread",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ],
      }),
      notifyByEmail: async () => {
        throw new Error("Resend temporary failure");
      },
    }
  );
  assert.equal(saved.ignored, false);
  assert.equal(saved.message.name, "Bob");
});
