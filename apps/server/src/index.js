import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import fs from "node:fs";
import http from "http";
import jwt from "jsonwebtoken";
import { Server as SocketIOServer } from "socket.io";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { PrismaClient, UserRole, UserStatus } from "@prisma/client";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import sanitizeHtml from "sanitize-html";

const prisma = new PrismaClient();

const pdfFontCandidates = [
  process.env.PDF_FONT_PATH,
  "C:/Windows/Fonts/malgun.ttf",
  "C:/Windows/Fonts/arialuni.ttf",
  "C:/Windows/Fonts/NotoSansCJK-Regular.ttc",
  "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
  "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
  "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
].filter(Boolean);

function getPdfFontPath() {
  return pdfFontCandidates.find((fontPath) => fs.existsSync(fontPath));
}

function sanitizePostContent(content) {
  return sanitizeHtml(content, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "blockquote",
      "pre",
      "code",
      "ul",
      "ol",
      "li",
      "a",
      "img",
      "div",
      "span",
      "mark",
      "h1",
      "h2",
      "h3",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title"],
      span: ["style"],
      mark: ["style"],
      p: ["style"],
      div: ["style"],
    },
    allowedStyles: {
      "*": {
        color: [/^#[0-9a-f]{3,6}$/i, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/i],
        "background-color": [/^#[0-9a-f]{3,6}$/i, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/i],
      },
    },
    allowedSchemes: ["http", "https", "mailto", "data"],
    allowedSchemesByTag: {
      img: ["http", "https", "data"],
    },
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer", target: "_blank" }),
    },
  }).trim();
}

async function ensureDefaultCategories() {
  const defaults = [
    { name: "Discussion", color: "#3b82f6" },
    { name: "Question", color: "#a855f7" },
    { name: "Lecture", color: "#10b981" },
  ];
  for (const c of defaults) {
    // eslint-disable-next-line no-await-in-loop
    await prisma.postCategory.upsert({
      where: { name: c.name },
      update: { color: c.color },
      create: c,
    });
  }
}

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

const configuredWebOrigins = (process.env.WEB_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

function isPrivateIPv4(hostname) {
  const parts = hostname.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  return (
    parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
  );
}

function isAllowedWebOrigin(origin) {
  if (!origin) return true;
  if (configuredWebOrigins.includes(origin)) return true;

  try {
    const url = new URL(origin);
    const isDevWebPort = url.port === "3000";
    const isLocalHost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    return isDevWebPort && (isLocalHost || isPrivateIPv4(url.hostname));
  } catch {
    return false;
  }
}

function corsOrigin(origin, callback) {
  if (isAllowedWebOrigin(origin)) {
    callback(null, true);
    return;
  }
  callback(new Error("not_allowed_by_cors"));
}

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  }),
);

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
});

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");
  return secret;
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, status: user.status },
    getJwtSecret(),
    { expiresIn: "7d" },
  );
}

function setAuthCookie(res, token) {
  res.cookie("auth", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

async function authRequired(req, res, next) {
  try {
    const authHeader = req.get("authorization") || "";
    const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;
    const token = req.cookies?.auth || bearerToken;
    if (!token) return res.status(401).json({ error: "unauthorized" });
    const payload = jwt.verify(token, getJwtSecret());
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) return res.status(401).json({ error: "unauthorized" });
    if (user.status !== UserStatus.APPROVED)
      return res.status(403).json({ error: `user_${user.status.toLowerCase()}` });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "unauthorized" });
  }
}

function adminRequired(req, res, next) {
  if (req.user?.role !== UserRole.ADMIN) {
    return res.status(403).json({ error: "forbidden" });
  }
  next();
}

io.on("connection", (socket) => {
  socket.on("auth", async ({ token }) => {
    try {
      const payload = jwt.verify(token, getJwtSecret());
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.status !== UserStatus.APPROVED) return;
      socket.join(`user:${user.id}`);
      socket.join("feed");
    } catch {
      // ignore
    }
  });
});

const SignupSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(6).max(200),
});

const LoginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

const ProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/),
  avatarUrl: z
    .string()
    .max(1_500_000)
    .refine((value) => !value || value.startsWith("data:image/") || /^https?:\/\//.test(value), "invalid_avatar")
    .optional()
    .nullable(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).max(200).optional(),
}).refine((value) => !value.newPassword || !!value.currentPassword, {
  message: "current_password_required",
  path: ["currentPassword"],
});

app.get("/healthz", (_req, res) => res.json({ ok: true }));

app.post("/auth/signup", async (req, res) => {
  const parsed = SignupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { fullName, username, password } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) return res.status(409).json({ error: "username_taken" });

  const isFirstUser = (await prisma.user.count()) === 0;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      fullName,
      username,
      passwordHash,
      role: isFirstUser ? UserRole.ADMIN : UserRole.USER,
      status: isFirstUser ? UserStatus.APPROVED : UserStatus.PENDING,
    },
    select: { id: true, fullName: true, username: true, status: true, role: true },
  });

  if (!isFirstUser) {
    io.to("feed").emit("notification", {
      type: "user_signup_pending",
      user: { id: user.id, fullName: user.fullName, username: user.username },
      createdAt: new Date().toISOString(),
    });
  }

  res.json({ user });
});

app.post("/auth/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { username, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) return res.status(401).json({ error: "invalid_credentials" });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "invalid_credentials" });
  if (user.status !== UserStatus.APPROVED)
    return res.status(403).json({ error: `user_${user.status.toLowerCase()}` });

  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({
    user: {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      role: user.role,
      avatarUrl: user.avatarUrl,
    },
    token,
  });
});

app.post("/auth/logout", (req, res) => {
  res.clearCookie("auth");
  res.json({ ok: true });
});

app.get("/me", authRequired, (req, res) => {
  const u = req.user;
  res.json({
    user: {
      id: u.id,
      fullName: u.fullName,
      username: u.username,
      role: u.role,
      avatarUrl: u.avatarUrl,
    },
  });
});

app.patch("/me", authRequired, async (req, res) => {
  const parsed = ProfileSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  if (parsed.data.username !== req.user.username) {
    const existing = await prisma.user.findUnique({ where: { username: parsed.data.username } });
    if (existing && existing.id !== req.user.id) return res.status(409).json({ error: "username_taken" });
  }

  let passwordHash;
  if (parsed.data.newPassword) {
    const ok = await bcrypt.compare(parsed.data.currentPassword || "", req.user.passwordHash);
    if (!ok) return res.status(401).json({ error: "invalid_current_password" });
    passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  }

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      fullName: parsed.data.fullName,
      username: parsed.data.username,
      avatarUrl: parsed.data.avatarUrl || null,
      ...(passwordHash ? { passwordHash } : {}),
    },
    select: { id: true, fullName: true, username: true, role: true, avatarUrl: true },
  });

  res.json({ user });
});

function getProfileRanges() {
  const now = new Date();
  const startOfWeek = new Date(now);
  const day = startOfWeek.getDay();
  const diffToMonday = (day + 6) % 7;
  startOfWeek.setDate(startOfWeek.getDate() - diffToMonday);
  startOfWeek.setHours(0, 0, 0, 0);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);

  return { startOfWeek, startOfMonth, startOfYear };
}

async function buildWeeklyLeaderboard(modelName) {
  const { startOfWeek } = getProfileRanges();
  const rows = await prisma[modelName].groupBy({
    by: ["authorId"],
    where: { createdAt: { gte: startOfWeek } },
    _count: { _all: true },
    orderBy: { _count: { authorId: "desc" } },
    take: 3,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: rows.map((row) => row.authorId) } },
    select: { id: true, fullName: true, username: true, avatarUrl: true },
  });
  const byId = new Map(users.map((user) => [user.id, user]));

  return rows
    .map((row) => ({ user: byId.get(row.authorId), count: row._count._all }))
    .filter((entry) => entry.user);
}

app.get("/leaderboard/weekly", authRequired, async (_req, res) => {
  const [posters, commenters] = await Promise.all([
    buildWeeklyLeaderboard("post"),
    buildWeeklyLeaderboard("comment"),
  ]);

  res.json({ posters, commenters });
});

app.get("/users/:id/profile", authRequired, async (req, res) => {
  const id = req.params.id;
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, fullName: true, username: true, role: true, avatarUrl: true, createdAt: true },
  });
  if (!user) return res.status(404).json({ error: "not_found" });

  const { startOfWeek, startOfMonth, startOfYear } = getProfileRanges();
  const [postTotal, postWeek, postMonth, postYear, commentTotal, commentWeek, commentMonth, commentYear, posts, comments, favorites] = await Promise.all([
    prisma.post.count({ where: { authorId: id } }),
    prisma.post.count({ where: { authorId: id, createdAt: { gte: startOfWeek } } }),
    prisma.post.count({ where: { authorId: id, createdAt: { gte: startOfMonth } } }),
    prisma.post.count({ where: { authorId: id, createdAt: { gte: startOfYear } } }),
    prisma.comment.count({ where: { authorId: id } }),
    prisma.comment.count({ where: { authorId: id, createdAt: { gte: startOfWeek } } }),
    prisma.comment.count({ where: { authorId: id, createdAt: { gte: startOfMonth } } }),
    prisma.comment.count({ where: { authorId: id, createdAt: { gte: startOfYear } } }),
    prisma.post.findMany({
      where: { authorId: id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        content: true,
        createdAt: true,
        updatedAt: true,
        category: { select: { id: true, name: true, color: true } },
        _count: { select: { comments: true, reactions: true } },
      },
    }),
    prisma.comment.findMany({
      where: { authorId: id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        content: true,
        createdAt: true,
        post: { select: { id: true, title: true } },
        _count: { select: { reactions: true } },
      },
    }),
    id === req.user.id
      ? prisma.favoritePost.findMany({
          where: { userId: req.user.id },
          orderBy: { createdAt: "desc" },
          take: 30,
          select: {
            id: true,
            createdAt: true,
            post: {
              select: {
                id: true,
                title: true,
                content: true,
                createdAt: true,
                updatedAt: true,
                category: { select: { id: true, name: true, color: true } },
                author: { select: { id: true, fullName: true, username: true, avatarUrl: true } },
                _count: { select: { comments: true, reactions: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  res.json({
    user,
    stats: {
      posts: { total: postTotal, week: postWeek, month: postMonth, year: postYear },
      comments: { total: commentTotal, week: commentWeek, month: commentMonth, year: commentYear },
    },
    posts,
    comments,
    favorites,
  });
});

app.get("/admin/users/pending", authRequired, adminRequired, async (_req, res) => {
  const pending = await prisma.user.findMany({
    where: { status: UserStatus.PENDING },
    orderBy: { createdAt: "asc" },
    select: { id: true, fullName: true, username: true, createdAt: true },
  });
  res.json({ users: pending });
});

app.get("/admin/users", authRequired, adminRequired, async (_req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      fullName: true,
      username: true,
      createdAt: true,
      role: true,
      status: true,
      avatarUrl: true,
      _count: { select: { posts: true, comments: true, reactions: true } },
    },
  });
  res.json({ users });
});

app.post("/admin/users/:id/approve", authRequired, adminRequired, async (req, res) => {
  const id = req.params.id;
  const user = await prisma.user.update({
    where: { id },
    data: { status: UserStatus.APPROVED },
    select: { id: true, fullName: true, username: true, status: true },
  });
  io.to(`user:${id}`).emit("notification", { type: "account_approved", createdAt: new Date().toISOString() });
  res.json({ user });
});

app.post("/admin/users/:id/block", authRequired, adminRequired, async (req, res) => {
  const id = req.params.id;
  const user = await prisma.user.update({
    where: { id },
    data: { status: UserStatus.BLOCKED },
    select: { id: true, status: true },
  });
  res.json({ user });
});

app.post("/admin/users/:id/unblock", authRequired, adminRequired, async (req, res) => {
  const id = req.params.id;
  const user = await prisma.user.update({
    where: { id },
    data: { status: UserStatus.APPROVED },
    select: { id: true, status: true },
  });
  res.json({ user });
});

app.post("/admin/users/:id/make-admin", authRequired, adminRequired, async (req, res) => {
  const id = req.params.id;
  const user = await prisma.user.update({
    where: { id },
    data: { role: UserRole.ADMIN },
    select: { id: true, role: true },
  });
  res.json({ user });
});

app.delete("/admin/users/:id", authRequired, adminRequired, async (req, res) => {
  const id = req.params.id;
  await prisma.user.delete({ where: { id } });
  res.json({ ok: true });
});

app.get("/categories", authRequired, async (_req, res) => {
  const categories = await prisma.postCategory.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, color: true },
  });
  res.json({ categories });
});

const CreatePostSchema = z.object({
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().min(1).max(1_500_000),
  categoryId: z.string().min(1),
});

const UpdatePostSchema = z.object({
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().min(1).max(1_500_000),
  categoryId: z.string().min(1),
});

app.get("/posts", authRequired, async (_req, res) => {
  const posts = await prisma.post.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      author: { select: { id: true, fullName: true, username: true, avatarUrl: true } },
      category: { select: { id: true, name: true, color: true } },
      _count: { select: { comments: true, reactions: true } },
    },
  });
  res.json({ posts });
});

app.post("/posts", authRequired, async (req, res) => {
  const parsed = CreatePostSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { title, categoryId } = parsed.data;
  const content = sanitizePostContent(parsed.data.content);
  if (!content) return res.status(400).json({ error: "invalid_input" });

  const post = await prisma.post.create({
    data: { title, content, categoryId, authorId: req.user.id },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      author: { select: { id: true, fullName: true, username: true, avatarUrl: true } },
      category: { select: { id: true, name: true, color: true } },
    },
  });

  io.to("feed").emit("notification", {
    type: "post_created",
    post: { id: post.id, title: post.title, category: post.category },
    author: post.author,
    createdAt: new Date().toISOString(),
  });

  res.json({ post });
});

app.put("/posts/:id", authRequired, async (req, res) => {
  const id = req.params.id;
  const parsed = UpdatePostSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const existing = await prisma.post.findUnique({ where: { id }, select: { id: true, authorId: true } });
  if (!existing) return res.status(404).json({ error: "not_found" });
  if (existing.authorId !== req.user.id && req.user.role !== UserRole.ADMIN)
    return res.status(403).json({ error: "forbidden" });

  const content = sanitizePostContent(parsed.data.content);
  if (!content) return res.status(400).json({ error: "invalid_input" });

  const post = await prisma.post.update({
    where: { id },
    data: {
      title: parsed.data.title,
      content,
      categoryId: parsed.data.categoryId,
    },
    select: {
      id: true,
      title: true,
      content: true,
      updatedAt: true,
      category: { select: { id: true, name: true, color: true } },
    },
  });
  res.json({ post });
});

app.get("/posts/:id", authRequired, async (req, res) => {
  const id = req.params.id;
  const post = await prisma.post.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      author: { select: { id: true, fullName: true, username: true, avatarUrl: true } },
      category: { select: { id: true, name: true, color: true } },
      comments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          parentId: true,
          content: true,
          createdAt: true,
          updatedAt: true,
          author: { select: { id: true, fullName: true, username: true, avatarUrl: true } },
          _count: { select: { reactions: true } },
          reactions: { select: { id: true, emoji: true, userId: true } },
        },
      },
      reactions: {
        select: { id: true, emoji: true, userId: true },
      },
      favoritePosts: { where: { userId: req.user.id }, select: { id: true } },
      _count: { select: { reactions: true, favoritePosts: true } },
    },
  });
  if (!post) return res.status(404).json({ error: "not_found" });
  const { favoritePosts, _count, ...rest } = post;
  res.json({
    post: {
      ...rest,
      isFavorited: favoritePosts.length > 0,
      favoriteCount: _count.favoritePosts,
      _count,
    },
  });
});

app.post("/posts/:id/favorite/toggle", authRequired, async (req, res) => {
  const postId = req.params.id;
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) return res.status(404).json({ error: "not_found" });

  const where = { userId_postId: { userId: req.user.id, postId } };
  const existing = await prisma.favoritePost.findUnique({ where, select: { id: true } });

  if (existing) {
    await prisma.favoritePost.delete({ where });
    const favoriteCount = await prisma.favoritePost.count({ where: { postId } });
    res.json({ isFavorited: false, favoriteCount });
    return;
  }

  await prisma.favoritePost.create({ data: { userId: req.user.id, postId } });
  const favoriteCount = await prisma.favoritePost.count({ where: { postId } });
  res.json({ isFavorited: true, favoriteCount });
});

const CreateCommentSchema = z.object({
  content: z.string().trim().min(1).max(20_000),
  parentId: z.string().optional(),
});

const UpdateCommentSchema = z.object({
  content: z.string().trim().min(1).max(20_000),
});

app.post("/posts/:id/comments", authRequired, async (req, res) => {
  const postId = req.params.id;
  const parsed = CreateCommentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const postExists = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, title: true, authorId: true },
  });
  if (!postExists) return res.status(404).json({ error: "not_found" });

  if (parsed.data.parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: parsed.data.parentId },
      select: { id: true, postId: true },
    });
    if (!parent || parent.postId !== postId) return res.status(400).json({ error: "invalid_parent" });
  }

  const comment = await prisma.comment.create({
    data: {
      postId,
      authorId: req.user.id,
      content: parsed.data.content,
      parentId: parsed.data.parentId || null,
    },
    select: {
      id: true,
      content: true,
      createdAt: true,
      parentId: true,
      author: { select: { id: true, fullName: true, username: true, avatarUrl: true } },
    },
  });

  io.to("feed").emit("notification", {
    type: "comment_created",
    post: { id: postId, title: postExists.title },
    comment: { id: comment.id },
    author: comment.author,
    createdAt: new Date().toISOString(),
  });

  res.json({ comment });
});

app.put("/comments/:id", authRequired, async (req, res) => {
  const id = req.params.id;
  const parsed = UpdateCommentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const comment = await prisma.comment.findUnique({
    where: { id },
    select: { id: true, authorId: true },
  });
  if (!comment) return res.status(404).json({ error: "not_found" });
  if (comment.authorId !== req.user.id && req.user.role !== "ADMIN") return res.status(403).json({ error: "forbidden" });

  const updated = await prisma.comment.update({
    where: { id },
    data: { content: parsed.data.content },
    select: {
      id: true,
      content: true,
      updatedAt: true,
    },
  });

  res.json({ comment: updated });
});

app.delete("/comments/:id", authRequired, async (req, res) => {
  const id = req.params.id;
  const comment = await prisma.comment.findUnique({
    where: { id },
    select: { id: true, authorId: true },
  });
  if (!comment) return res.status(404).json({ error: "not_found" });
  if (comment.authorId !== req.user.id && req.user.role !== "ADMIN") return res.status(403).json({ error: "forbidden" });

  await prisma.comment.delete({ where: { id } });
  res.json({ ok: true });
});

const ReactionSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
  targetType: z.enum(["POST", "COMMENT"]),
  postId: z.string().optional(),
  commentId: z.string().optional(),
});

app.post("/reactions/toggle", authRequired, async (req, res) => {
  const parsed = ReactionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input" });

  const { emoji, targetType, postId, commentId } = parsed.data;
  if (targetType === "POST" && !postId) return res.status(400).json({ error: "invalid_input" });
  if (targetType === "COMMENT" && !commentId) return res.status(400).json({ error: "invalid_input" });

  const existing = await prisma.reaction.findFirst({
    where: {
      userId: req.user.id,
      targetType,
      emoji,
      postId: targetType === "POST" ? postId : null,
      commentId: targetType === "COMMENT" ? commentId : null,
    },
    select: { id: true },
  });

  if (existing) {
    await prisma.reaction.delete({ where: { id: existing.id } });
    return res.json({ ok: true, active: false });
  }

  await prisma.reaction.create({
    data: {
      emoji,
      userId: req.user.id,
      targetType,
      postId: targetType === "POST" ? postId : null,
      commentId: targetType === "COMMENT" ? commentId : null,
    },
  });

  if (targetType === "POST") {
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        title: true,
        authorId: true,
      },
    });
    if (post && post.authorId !== req.user.id) {
      io.to(`user:${post.authorId}`).emit("notification", {
        type: "reaction_created",
        targetType,
        emoji,
        post: { id: post.id, title: post.title },
        author: {
          id: req.user.id,
          fullName: req.user.fullName,
          username: req.user.username,
          avatarUrl: req.user.avatarUrl,
        },
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (targetType === "COMMENT") {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        authorId: true,
        post: { select: { id: true, title: true } },
      },
    });
    if (comment && comment.authorId !== req.user.id) {
      io.to(`user:${comment.authorId}`).emit("notification", {
        type: "reaction_created",
        targetType,
        emoji,
        post: { id: comment.post.id, title: comment.post.title },
        comment: { id: comment.id },
        author: {
          id: req.user.id,
          fullName: req.user.fullName,
          username: req.user.username,
          avatarUrl: req.user.avatarUrl,
        },
        createdAt: new Date().toISOString(),
      });
    }
  }

  res.json({ ok: true, active: true });
});

async function getExportData() {
  const posts = await prisma.post.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      category: { select: { name: true } },
      author: { select: { fullName: true, username: true } },
      comments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          content: true,
          createdAt: true,
          updatedAt: true,
          author: { select: { fullName: true, username: true } },
        },
      },
    },
  });
  return posts;
}

function stripHtmlForExport(value) {
  return sanitizeHtml(value || "", { allowedTags: [], allowedAttributes: {} })
    .replace(/\u00a0/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function drawDivider(doc) {
  doc
    .moveDown(0.8)
    .strokeColor("#e5e7eb")
    .lineWidth(1)
    .moveTo(50, doc.y)
    .lineTo(545, doc.y)
    .stroke()
    .moveDown(0.8);
}

function ensurePdfSpace(doc, needed = 100) {
  if (doc.y + needed > doc.page.height - doc.page.margins.bottom) doc.addPage();
}

function writePostsPdf(res, posts, { title, subtitle, filename }) {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

  const doc = new PDFDocument({
    size: "A4",
    margin: 50,
    bufferPages: true,
    info: {
      Title: title,
      Subject: subtitle,
    },
  });
  doc.pipe(res);
  const fontPath = getPdfFontPath();
  if (fontPath) {
    doc.registerFont("Unicode", fontPath);
    doc.font("Unicode");
  }

  doc.fillColor("#111827").fontSize(22).text(title, { lineGap: 2 });
  doc.moveDown(0.2);
  doc.fillColor("#6b7280").fontSize(10).text(subtitle);
  doc.text(`Generated: ${new Date().toLocaleString()}`);
  doc.text(`Posts: ${posts.length}`);
  drawDivider(doc);

  for (const [index, p] of posts.entries()) {
    ensurePdfSpace(doc, 160);
    doc.fillColor("#6b7280").fontSize(9).text(`Post ${index + 1} of ${posts.length}`);
    doc.fillColor("#111827").fontSize(16).text(p.title, { lineGap: 3 });
    doc.moveDown(0.2);
    doc
      .fillColor("#6b7280")
      .fontSize(10)
      .text(`${p.category.name} | ${p.author.fullName} (@${p.author.username})`);
    doc.text(`Created: ${p.createdAt.toLocaleString()} | Updated: ${p.updatedAt.toLocaleString()}`);
    doc.moveDown(0.5);

    const content = stripHtmlForExport(p.content);
    doc.fillColor("#111827").fontSize(11).text(content || "(No content)", {
      width: 495,
      lineGap: 3,
      paragraphGap: 6,
    });

    if (p.comments.length > 0) {
      doc.moveDown(0.8);
      ensurePdfSpace(doc, 70);
      doc.fillColor("#111827").fontSize(12).text(`Comments (${p.comments.length})`, { underline: true });
      doc.moveDown(0.3);
      for (const c of p.comments) {
        ensurePdfSpace(doc, 70);
        doc
          .fillColor("#374151")
          .fontSize(10)
          .text(`${c.author.fullName} (@${c.author.username}) | ${c.createdAt.toLocaleString()}`);
        doc.fillColor("#111827").fontSize(10).text(stripHtmlForExport(c.content), {
          indent: 14,
          lineGap: 2,
          paragraphGap: 4,
        });
        doc.moveDown(0.35);
      }
    }

    drawDivider(doc);
  }

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc
      .fillColor("#9ca3af")
      .fontSize(8)
      .text(`Page ${i + 1} of ${range.count}`, 50, doc.page.height - 35, { align: "center" });
  }

  doc.end();
}

app.get("/export/posts.xlsx", authRequired, adminRequired, async (_req, res) => {
  const posts = await getExportData();
  const wb = new ExcelJS.Workbook();

  const wsPosts = wb.addWorksheet("Posts");
  wsPosts.columns = [
    { header: "Post ID", key: "id", width: 26 },
    { header: "Type", key: "type", width: 14 },
    { header: "Title", key: "title", width: 40 },
    { header: "Author", key: "author", width: 22 },
    { header: "Username", key: "username", width: 16 },
    { header: "Created At", key: "createdAt", width: 22 },
    { header: "Updated At", key: "updatedAt", width: 22 },
    { header: "Content", key: "content", width: 80 },
  ];

  for (const p of posts) {
    wsPosts.addRow({
      id: p.id,
      type: p.category.name,
      title: p.title,
      author: p.author.fullName,
      username: p.author.username,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      content: p.content,
    });
  }
  wsPosts.getRow(1).font = { bold: true };

  const wsComments = wb.addWorksheet("Comments");
  wsComments.columns = [
    { header: "Comment ID", key: "id", width: 26 },
    { header: "Post ID", key: "postId", width: 26 },
    { header: "Post Title", key: "postTitle", width: 40 },
    { header: "Author", key: "author", width: 22 },
    { header: "Username", key: "username", width: 16 },
    { header: "Created At", key: "createdAt", width: 22 },
    { header: "Updated At", key: "updatedAt", width: 22 },
    { header: "Content", key: "content", width: 80 },
  ];

  for (const p of posts) {
    for (const c of p.comments) {
      wsComments.addRow({
        id: c.id,
        postId: p.id,
        postTitle: p.title,
        author: c.author.fullName,
        username: c.author.username,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        content: c.content,
      });
    }
  }
  wsComments.getRow(1).font = { bold: true };

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  res.setHeader("Content-Disposition", 'attachment; filename="discussion-export.xlsx"');
  await wb.xlsx.write(res);
  res.end();
});

app.get("/export/posts.pdf", authRequired, adminRequired, async (_req, res) => {
  const posts = await getExportData();
  writePostsPdf(res, posts, {
    title: "Discussion Export",
    subtitle: "All posts and comments",
    filename: "discussion-export.pdf",
  });
});

app.get("/export/all-posts.pdf", authRequired, async (_req, res) => {
  const posts = await getExportData();
  writePostsPdf(res, posts, {
    title: "All Posts",
    subtitle: "Readable export of all discussion posts and comments",
    filename: "all-posts.pdf",
  });
});

app.get("/export/favorite-posts.pdf", authRequired, async (req, res) => {
  const favorites = await prisma.favoritePost.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "asc" },
    select: {
      post: {
        select: {
          id: true,
          title: true,
          content: true,
          createdAt: true,
          updatedAt: true,
          category: { select: { name: true } },
          author: { select: { fullName: true, username: true } },
          comments: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              content: true,
              createdAt: true,
              updatedAt: true,
              author: { select: { fullName: true, username: true } },
            },
          },
        },
      },
    },
  });

  writePostsPdf(res, favorites.map((favorite) => favorite.post), {
    title: "Favorite Posts",
    subtitle: "Readable export of your saved posts and comments",
    filename: "favorite-posts.pdf",
  });
});

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || "0.0.0.0";
server.listen(port, host, () => {
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://${host}:${port}`);
});

ensureDefaultCategories().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to seed categories", err);
});

