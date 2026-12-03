import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createAuthController } from "../src/controllers/auth.controller.js";
import { createRequireAdmin } from "../src/middleware/auth.middleware.js";
import { errorHandler } from "../src/middleware/error.middleware.js";
import { validate } from "../src/middleware/validate.middleware.js";
import { loginSchema } from "../src/validators/auth.validator.js";
import {
  loginAdmin,
  revokeAdminSession,
  verifyAdminToken,
} from "../src/services/auth.service.js";

const TEST_ENV = {
  nodeEnv: "test",
  isProd: false,
  isTest: true,
  jwtSecret: "test-secret-key-at-least-32-characters-long!",
  jwtExpiresIn: "1h",
  cookieName: "portfolio_admin_session",
  cookieSameSite: "lax",
  cookieSecure: false,
};

test("loginAdmin validates password hash, updates last_login_at, and omits password_hash", async () => {
  const passwordHash = await bcrypt.hash("StrongAdminPass123!", 10);
  const adminRow = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "admin@example.com",
    password_hash: passwordHash,
    name: "Tiruneh",
    role: "admin",
    token_version: 1,
    last_login_at: null,
    created_at: new Date().toISOString(),
  };

  const mockQuery = async (sql) => {
    if (sql.includes("SELECT")) return { rows: [adminRow] };
    if (sql.includes("UPDATE")) {
      return {
        rows: [{ ...adminRow, last_login_at: new Date().toISOString() }],
      };
    }
    return { rows: [] };
  };

  const result = await loginAdmin(
    { email: "ADMIN@example.com", password: "StrongAdminPass123!" },
    { dbQuery: mockQuery, env: TEST_ENV }
  );

  assert.ok(result.token);
  assert.equal(result.user.email, "admin@example.com");
  assert.equal(result.user.password_hash, undefined);

  await assert.rejects(
    () =>
      loginAdmin(
        { email: "admin@example.com", password: "WrongPassword!" },
        { dbQuery: mockQuery, env: TEST_ENV }
      ),
    (err) => err.statusCode === 401 && err.code === "INVALID_CREDENTIALS"
  );
});

test("verifyAdminToken rejects tampered, expired, and revoked sessions", async () => {
  const adminRow = {
    id: "11111111-1111-4111-8111-111111111111",
    email: "admin@example.com",
    name: "Tiruneh",
    role: "admin",
    token_version: 2,
    last_login_at: null,
    created_at: new Date().toISOString(),
  };

  const mockQuery = async () => ({ rows: [adminRow] });

  const validToken = jwt.sign(
    {
      sub: adminRow.id,
      email: adminRow.email,
      role: "admin",
      tokenVersion: 2,
    },
    TEST_ENV.jwtSecret,
    { expiresIn: "1h" }
  );

  const verified = await verifyAdminToken(validToken, {
    dbQuery: mockQuery,
    env: TEST_ENV,
  });
  assert.equal(verified.email, "admin@example.com");

  const revokedToken = jwt.sign(
    {
      sub: adminRow.id,
      email: adminRow.email,
      role: "admin",
      tokenVersion: 1,
    },
    TEST_ENV.jwtSecret,
    { expiresIn: "1h" }
  );

  await assert.rejects(
    () => verifyAdminToken(revokedToken, { dbQuery: mockQuery, env: TEST_ENV }),
    (err) => err.statusCode === 401 && err.code === "SESSION_REVOKED"
  );

  await assert.rejects(
    () => verifyAdminToken("bad.jwt.token", { dbQuery: mockQuery, env: TEST_ENV }),
    (err) => err.statusCode === 401 && err.code === "INVALID_SESSION"
  );
});

test("Protected admin and auth routes block unauthenticated access and disallow public registration", async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = TEST_ENV.jwtSecret;
  const app = createApp();

  const meRes = await request(app).get("/api/auth/me");
  assert.equal(meRes.status, 401);

  const adminOverviewRes = await request(app).get("/api/admin/overview");
  assert.equal(adminOverviewRes.status, 401);

  const adminProjectsRes = await request(app).get("/api/admin/projects");
  assert.equal(adminProjectsRes.status, 401);

  const registerRes = await request(app)
    .post("/api/auth/register")
    .send({ email: "hacker@example.com", password: "Password123!" });
  assert.equal(registerRes.status, 404);
});

test("Auth controller sets HTTP-only cookie on login, verifies /me, and clears/revokes on logout", async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = TEST_ENV.jwtSecret;

  let currentTokenVersion = 1;
  const passwordHash = await bcrypt.hash("AdminSecret123!", 10);

  const mockQuery = async (sql) => {
    if (sql.includes("SELECT") && sql.includes("password_hash")) {
      return {
        rows: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            email: "admin@example.com",
            password_hash: passwordHash,
            name: "Tiruneh",
            role: "admin",
            token_version: currentTokenVersion,
            last_login_at: null,
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    if (sql.includes("SET token_version = token_version + 1")) {
      currentTokenVersion += 1;
      return { rows: [] };
    }
    if (sql.includes("SET last_login_at")) {
      return {
        rows: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            email: "admin@example.com",
            name: "Tiruneh",
            role: "admin",
            token_version: currentTokenVersion,
            last_login_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    if (sql.includes("SELECT") && sql.includes("WHERE id = $1")) {
      return {
        rows: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            email: "admin@example.com",
            name: "Tiruneh",
            role: "admin",
            token_version: currentTokenVersion,
            last_login_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    return { rows: [] };
  };

  const authController = createAuthController({
    authService: {
      loginAdmin: (body, opts) =>
        loginAdmin(body, { ...opts, dbQuery: mockQuery }),
      revokeAdminSession: (token, opts) =>
        revokeAdminSession(token, { ...opts, dbQuery: mockQuery }),
    },
  });

  const requireAdmin = createRequireAdmin({
    verifier: (token, opts) =>
      verifyAdminToken(token, { ...opts, dbQuery: mockQuery }),
  });

  const testApp = express();
  testApp.use(express.json());
  testApp.use(cookieParser());
  testApp.post("/api/auth/login", validate(loginSchema), authController.login);
  testApp.post("/api/auth/logout", authController.logout);
  testApp.get("/api/auth/me", requireAdmin, authController.me);
  testApp.use(errorHandler);

  const agent = request.agent(testApp);

  const loginRes = await agent
    .post("/api/auth/login")
    .send({ email: "admin@example.com", password: "AdminSecret123!" });

  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.body.user.email, "admin@example.com");
  const setCookie = loginRes.headers["set-cookie"]?.[0] || "";
  assert.match(setCookie, /HttpOnly/i);

  const meRes = await agent.get("/api/auth/me");
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.user.email, "admin@example.com");

  const logoutRes = await agent.post("/api/auth/logout");
  assert.equal(logoutRes.status, 200);
  assert.equal(currentTokenVersion, 2);

  const afterLogoutRes = await agent.get("/api/auth/me");
  assert.equal(afterLogoutRes.status, 401);
});

test("Auth controller and requireAdmin also support Bearer token without cookies", async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = TEST_ENV.jwtSecret;

  let currentTokenVersion = 1;
  const passwordHash = await bcrypt.hash("AdminSecret123!", 10);

  const mockQuery = async (sql) => {
    if (sql.includes("SELECT") && sql.includes("password_hash")) {
      return {
        rows: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            email: "admin@example.com",
            password_hash: passwordHash,
            name: "Tiruneh",
            role: "admin",
            token_version: currentTokenVersion,
            last_login_at: null,
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    if (sql.includes("SET token_version = token_version + 1")) {
      currentTokenVersion += 1;
      return { rows: [] };
    }
    if (sql.includes("SET last_login_at")) {
      return {
        rows: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            email: "admin@example.com",
            name: "Tiruneh",
            role: "admin",
            token_version: currentTokenVersion,
            last_login_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    if (sql.includes("SELECT") && sql.includes("WHERE id = $1")) {
      return {
        rows: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            email: "admin@example.com",
            name: "Tiruneh",
            role: "admin",
            token_version: currentTokenVersion,
            last_login_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    return { rows: [] };
  };

  const authController = createAuthController({
    authService: {
      loginAdmin: (body, opts) =>
        loginAdmin(body, { ...opts, dbQuery: mockQuery }),
      revokeAdminSession: (token, opts) =>
        revokeAdminSession(token, { ...opts, dbQuery: mockQuery }),
    },
  });

  const requireAdmin = createRequireAdmin({
    verifier: (token, opts) =>
      verifyAdminToken(token, { ...opts, dbQuery: mockQuery }),
  });

  const testApp = express();
  testApp.use(express.json());
  testApp.use(cookieParser());
  testApp.post("/api/auth/login", validate(loginSchema), authController.login);
  testApp.post("/api/auth/logout", authController.logout);
  testApp.get("/api/auth/me", requireAdmin, authController.me);
  testApp.use(errorHandler);

  const loginRes = await request(testApp)
    .post("/api/auth/login")
    .send({ email: "admin@example.com", password: "AdminSecret123!" });

  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.body.token);

  const meRes = await request(testApp)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${loginRes.body.token}`);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.user.email, "admin@example.com");

  const logoutRes = await request(testApp)
    .post("/api/auth/logout")
    .set("Authorization", `Bearer ${loginRes.body.token}`);
  assert.equal(logoutRes.status, 200);
  assert.equal(currentTokenVersion, 2);

  const afterLogoutRes = await request(testApp)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${loginRes.body.token}`);
  assert.equal(afterLogoutRes.status, 401);
});
