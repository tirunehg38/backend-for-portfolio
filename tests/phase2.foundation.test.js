import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { getEnv } from "../src/config/env.js";
import { validate } from "../src/middleware/validate.middleware.js";
import { errorHandler } from "../src/middleware/error.middleware.js";
import { AppError } from "../src/utils/AppError.js";

test("GET /api/health responds with service status when DB is unconfigured", async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "";
  process.env.NODE_ENV = "test";

  try {
    const app = createApp();
    const res = await request(app).get("/api/health");

    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.service, "portfolio-cms-api");
    assert.equal(res.body.database.configured, false);
    assert.equal(res.body.database.connected, false);
  } finally {
    if (prevDbUrl !== undefined) {
      process.env.DATABASE_URL = prevDbUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
  }
});

test("Unknown routes return structured 404 JSON error", async () => {
  process.env.NODE_ENV = "test";
  const app = createApp();
  const res = await request(app).get("/api/nonexistent-endpoint");

  assert.equal(res.status, 404);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.error.code, "NOT_FOUND");
});

test("validate middleware and errorHandler format Zod and AppError responses", async () => {
  process.env.NODE_ENV = "test";
  const testApp = express();
  testApp.use(express.json());

  const schema = z.object({
    email: z.string().email(),
  });

  testApp.post("/test-validate", validate(schema), (req, res) => {
    res.json({ ok: true, email: req.body.email });
  });

  testApp.get("/test-app-error", () => {
    throw new AppError(403, "Forbidden resource", null, "FORBIDDEN");
  });

  testApp.use(errorHandler);

  const badRes = await request(testApp)
    .post("/test-validate")
    .send({ email: "not-an-email" });
  assert.equal(badRes.status, 400);
  assert.equal(badRes.body.error.code, "VALIDATION_ERROR");
  assert.equal(badRes.body.error.details[0].path, "email");

  const okRes = await request(testApp)
    .post("/test-validate")
    .send({ email: "admin@example.com" });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.email, "admin@example.com");

  const errRes = await request(testApp).get("/test-app-error");
  assert.equal(errRes.status, 403);
  assert.equal(errRes.body.error.code, "FORBIDDEN");
  assert.equal(errRes.body.error.message, "Forbidden resource");
});

test("getEnv parses defaults cleanly", () => {
  const env = getEnv();
  assert.equal(typeof env.port, "number");
  assert.ok(env.supabaseStorageBucket.length > 0);
  assert.ok(env.cookieName.length > 0);
});

test("Root route responds cleanly and CORS strips trailing slash on FRONTEND_URL", async () => {
  const prevFrontend = process.env.FRONTEND_URL;
  process.env.NODE_ENV = "test";
  process.env.FRONTEND_URL = "https://my-portfolio.vercel.app/";

  try {
    const app = createApp();
    const rootRes = await request(app).get("/");
    assert.equal(rootRes.status, 200);
    assert.equal(rootRes.body.ok, true);

    const allowedRes = await request(app)
      .get("/api/health")
      .set("Origin", "https://my-portfolio.vercel.app");
    assert.equal(
      allowedRes.headers["access-control-allow-origin"],
      "https://my-portfolio.vercel.app"
    );

    const blockedRes = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example.com");
    assert.equal(blockedRes.status, 403);
    assert.equal(blockedRes.body.error.code, "CORS_NOT_ALLOWED");
  } finally {
    if (prevFrontend !== undefined) {
      process.env.FRONTEND_URL = prevFrontend;
    } else {
      delete process.env.FRONTEND_URL;
    }
  }
});
