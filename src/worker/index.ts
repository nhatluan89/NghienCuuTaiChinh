import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { getRuntimeSecret } from "./env";
import { createSessionToken, timingSafeEqualText, verifySessionToken } from "./crypto";
import { classifyDiscussionText, type EvidenceLevel } from "./classifier";
import { verifySingleEvidenceSource } from "./verification";
import { analyzeWithGeminiOrFallback, searchPublicDiscussionsWithTavily } from "./ai-research";

const app = new Hono<{ Bindings: Env }>();

const DEFAULT_LOCAL_PASSCODE = "123456";
const SESSION_COOKIE_NAME = "sdi_admin_session";

function getAdminSecret(env: Env): string {
  return getRuntimeSecret(env, "ADMIN_PASSCODE") ?? DEFAULT_LOCAL_PASSCODE;
}

function getSigningSecret(env: Env): string {
  return `sdi-hmac-${getAdminSecret(env)}`;
}

// Structured JSON error handler
app.onError((err, c) => {
  console.error(
    JSON.stringify({
      event: "worker_error",
      path: c.req.path,
      message: err.message,
    })
  );
  return c.json({ ok: false, error: err.message || "Lỗi máy chủ nội bộ" }, 500);
});

// ========================
// PUBLIC APIs (Phase 4)
// ========================

app.get("/api/health", async (c) => {
  const row = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM specs").first<{ cnt: number }>();
  return c.json({ ok: true, specsCount: row?.cnt ?? 0, timestamp: new Date().toISOString() });
});

app.get("/api/offers", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT slug, code, name, tagline, target_segment, value_proposition, deliverables, price_label, price_vnd, duration_label, is_active, views_count FROM offers WHERE is_active = 1 ORDER BY code ASC"
  ).all<{
    slug: string;
    code: string;
    name: string;
    tagline: string;
    target_segment: string;
    value_proposition: string;
    deliverables: string;
    price_label: string;
    price_vnd: number;
    duration_label: string;
    is_active: number;
    views_count: number;
  }>();

  const offers = results.map((o) => ({
    ...o,
    deliverables: JSON.parse(o.deliverables) as string[],
  }));

  return c.json({ ok: true, offers });
});

app.post("/api/offers/:slug/view", async (c) => {
  const slug = c.req.param("slug");
  await c.env.DB.prepare("UPDATE offers SET views_count = views_count + 1 WHERE slug = ?")
    .bind(slug)
    .run();
  return c.json({ ok: true });
});

app.post("/api/leads", async (c) => {
  const body = (await c.req.json()) as Record<string, unknown>;
  const required = [
    "offer_slug",
    "full_name",
    "contact_channel",
    "capital_tier",
    "last_difficulty",
    "how_handled",
    "loss_time_or_money",
    "past_paid_solution",
    "why_unsatisfied",
    "hiring_trigger",
  ];
  for (const field of required) {
    const val = body[field];
    if (typeof val !== "string" || val.trim().length === 0) {
      return c.json({ ok: false, error: `Vui lòng điền đầy đủ thông tin: ${field}` }, 400);
    }
  }

  const turnstileSecret = getRuntimeSecret(c.env, "TURNSTILE_SECRET_KEY");
  if (turnstileSecret) {
    const token = typeof body.turnstile_token === "string" ? body.turnstile_token : "";
    if (!token) {
      return c.json({ ok: false, error: "Vui lòng xác nhận chống bot (Turnstile)." }, 400);
    }
    const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: turnstileSecret, response: token }),
    });
    const verifyData = (await verifyRes.json()) as { success?: boolean };
    if (!verifyData.success) {
      return c.json({ ok: false, error: "Xác minh Turnstile không hợp lệ." }, 403);
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const offerSlug = String(body.offer_slug).trim();
  const utmSource = typeof body.utm_source === "string" && body.utm_source.trim() ? body.utm_source.trim() : "direct";
  const segmentGuess = typeof body.segment_guess === "string" && ["A", "B", "C", "D", "E", "F"].includes(body.segment_guess)
    ? body.segment_guess
    : "B";
  const preferredFormat =
    typeof body.preferred_format === "string" && body.preferred_format.trim()
      ? body.preferred_format.trim()
      : "1 buổi 1:1 (2h)";

  await c.env.DB.prepare(
    `INSERT INTO funnel_leads (
      id, offer_slug, utm_source, full_name, contact_channel, segment_guess, capital_tier,
      last_difficulty, how_handled, loss_time_or_money, past_paid_solution, why_unsatisfied,
      hiring_trigger, preferred_format, stage, paid_amount_vnd, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'responded', 0, '', ?, ?)`
  )
    .bind(
      id,
      offerSlug,
      utmSource,
      String(body.full_name).trim(),
      String(body.contact_channel).trim(),
      segmentGuess,
      String(body.capital_tier).trim(),
      String(body.last_difficulty).trim(),
      String(body.how_handled).trim(),
      String(body.loss_time_or_money).trim(),
      String(body.past_paid_solution).trim(),
      String(body.why_unsatisfied).trim(),
      String(body.hiring_trigger).trim(),
      preferredFormat,
      now,
      now
    )
    .run();

  // Also record an internal interview/offer response as E1 or E4 (if paid before) in evidences
  const pastPaid = String(body.past_paid_solution).toLowerCase();
  const hadPastPaid =
    !pastPaid.includes("chưa") &&
    !pastPaid.includes("không") &&
    pastPaid.length > 3;

  await c.env.DB.prepare(
    `INSERT INTO evidences (
      id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
      need_category, segment_code, capital_tier, investor_type, severity,
      existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
      verification_status, http_status, verification_note, created_at
    ) VALUES (?, ?, ?, 'OfferTest', ?, ?, ?, 'Quản trị rủi ro', ?, ?, 'Bán thời gian', 4, ?, 1, ?, 'H3', 'supporting', 'verified', 200, 'Ghi nhận trực tiếp từ form chẩn đoán Phase 4.', ?)`
  )
    .bind(
      crypto.randomUUID(),
      `Khảo sát ${offerSlug.toUpperCase()} - ${String(body.full_name).trim()}`,
      `offer://${offerSlug}/${id}`,
      now.slice(0, 10),
      `Khó khăn gần nhất: ${String(body.last_difficulty).trim()} | Đã trả phí trước đây: ${String(body.past_paid_solution).trim()} | Trigger thuê tư vấn: ${String(body.hiring_trigger).trim()}`,
      String(body.last_difficulty).trim().slice(0, 180),
      segmentGuess,
      String(body.capital_tier).trim(),
      String(body.how_handled).trim(),
      hadPastPaid ? "E4" : "E3",
      now
    )
    .run();

  console.log(JSON.stringify({ event: "lead_created", id, offerSlug, segmentGuess }));
  return c.json({ ok: true, id });
});

// ========================
// ADMIN AUTH APIs
// ========================

app.get("/api/admin/session", async (c) => {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  const usingDefaultPasscode = !getRuntimeSecret(c.env, "ADMIN_PASSCODE");
  if (!token) {
    return c.json({ ok: true, authenticated: false, usingDefaultPasscode });
  }
  const authenticated = await verifySessionToken(token, getSigningSecret(c.env));
  return c.json({ ok: true, authenticated, usingDefaultPasscode });
});

app.post("/api/admin/login", async (c) => {
  const body = (await c.req.json()) as { passcode?: string };
  const input = typeof body.passcode === "string" ? body.passcode : "";
  const expected = getAdminSecret(c.env);
  const matched = await timingSafeEqualText(input, expected);
  if (!matched) {
    return c.json({ ok: false, error: "Mật khẩu quản trị không đúng." }, 401);
  }
  const token = await createSessionToken(getSigningSecret(c.env));
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: new URL(c.req.url).protocol === "https:",
  });
  return c.json({ ok: true });
});

app.post("/api/admin/logout", (c) => {
  deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
  return c.json({ ok: true });
});

// Protect all other /api/admin/* routes
app.use("/api/admin/*", async (c, next) => {
  if (c.req.path === "/api/admin/session" || c.req.path === "/api/admin/login" || c.req.path === "/api/admin/logout") {
    return next();
  }
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (!token || !(await verifySessionToken(token, getSigningSecret(c.env)))) {
    return c.json({ ok: false, error: "Yêu cầu đăng nhập quản trị." }, 401);
  }
  return next();
});

// ========================
// ADMIN OVERVIEW & CONFIG STATUS
// ========================

app.get("/api/admin/overview", async (c) => {
  const [evidencesByLevel, verifyStats, planStats, funnelStats, offersRes, competitorRow] = await Promise.all([
    c.env.DB.prepare("SELECT evidence_level, COUNT(*) as cnt FROM evidences GROUP BY evidence_level").all<{
      evidence_level: string;
      cnt: number;
    }>(),
    c.env.DB.prepare("SELECT verification_status, COUNT(*) as cnt FROM evidences GROUP BY verification_status").all<{
      verification_status: string;
      cnt: number;
    }>(),
    c.env.DB.prepare("SELECT status, COUNT(*) as cnt FROM plan_tasks GROUP BY status").all<{
      status: string;
      cnt: number;
    }>(),
    c.env.DB.prepare("SELECT stage, COUNT(*) as cnt, COALESCE(SUM(paid_amount_vnd), 0) as revenue FROM funnel_leads GROUP BY stage").all<{
      stage: string;
      cnt: number;
      revenue: number;
    }>(),
    c.env.DB.prepare("SELECT slug, code, name, views_count FROM offers ORDER BY code ASC").all<{
      slug: string;
      code: string;
      name: string;
      views_count: number;
    }>(),
    c.env.DB.prepare("SELECT COUNT(*) as cnt FROM competitors").first<{ cnt: number }>(),
  ]);

  const totalViews = offersRes.results.reduce((acc, o) => acc + (o.views_count || 0), 0);
  const hasGemini = Boolean(getRuntimeSecret(c.env, "GEMINI_API_KEY"));
  const hasTavily = Boolean(getRuntimeSecret(c.env, "TAVILY_API_KEY"));
  const hasCustomPasscode = Boolean(getRuntimeSecret(c.env, "ADMIN_PASSCODE"));

  return c.json({
    ok: true,
    integrations: { hasGemini, hasTavily, hasCustomPasscode },
    evidencesByLevel: evidencesByLevel.results,
    verifyStats: verifyStats.results,
    planStats: planStats.results,
    funnelStats: funnelStats.results,
    offers: offersRes.results,
    totalViews,
    competitorsCount: competitorRow?.cnt ?? 0,
  });
});

// ========================
// SPECS & PLAN APIs
// ========================

app.get("/api/admin/specs", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM specs ORDER BY id ASC").all();
  return c.json({ ok: true, specs: results });
});

app.put("/api/admin/specs/:id", async (c) => {
  const id = c.req.param("id");
  const body = (await c.req.json()) as { content?: string };
  if (typeof body.content !== "string") {
    return c.json({ ok: false, error: "Nội dung spec không hợp lệ." }, 400);
  }
  await c.env.DB.prepare(
    "UPDATE specs SET content = ?, version = version + 1, updated_at = ? WHERE id = ?"
  )
    .bind(body.content, new Date().toISOString(), id)
    .run();
  return c.json({ ok: true });
});

app.get("/api/admin/plan", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM plan_tasks ORDER BY phase ASC, id ASC").all();
  return c.json({ ok: true, tasks: results });
});

app.patch("/api/admin/plan/:id", async (c) => {
  const id = c.req.param("id");
  const body = (await c.req.json()) as { status?: string };
  const allowed = ["pending", "in_progress", "done", "blocked"];
  if (!body.status || !allowed.includes(body.status)) {
    return c.json({ ok: false, error: "Trạng thái không hợp lệ." }, 400);
  }
  await c.env.DB.prepare("UPDATE plan_tasks SET status = ?, updated_at = ? WHERE id = ?")
    .bind(body.status, new Date().toISOString(), id)
    .run();
  return c.json({ ok: true });
});

// ========================
// EVIDENCES & AI RESEARCH (Phase 1 & 2)
// ========================

app.get("/api/admin/evidences", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM evidences ORDER BY created_at DESC LIMIT 200"
  ).all();
  return c.json({ ok: true, evidences: results });
});

app.post("/api/admin/evidences", async (c) => {
  const body = (await c.req.json()) as Record<string, unknown>;
  const rawQuote = typeof body.raw_quote === "string" ? body.raw_quote.trim() : "";
  const sourceUrl = typeof body.source_url === "string" ? body.source_url.trim() : "";
  if (!rawQuote || !sourceUrl) {
    return c.json({ ok: false, error: "Bắt buộc có nội dung trích dẫn và URL nguồn (AGENTS.md)." }, 400);
  }

  const auto = classifyDiscussionText(rawQuote);
  const requestedLevel = typeof body.evidence_level === "string" ? (body.evidence_level as EvidenceLevel) : auto.evidence_level;
  // AGENTS.md rule: never allow E5 unless created from real payment in Phase 4
  const safeLevel: EvidenceLevel = requestedLevel === "E5" ? "E4" : requestedLevel;

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `INSERT INTO evidences (
      id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
      need_category, segment_code, capital_tier, investor_type, severity,
      existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
      verification_status, http_status, verification_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, '', ?)`
  )
    .bind(
      id,
      typeof body.title === "string" && body.title.trim() ? body.title.trim() : auto.pain_summary.slice(0, 60),
      sourceUrl,
      typeof body.source_platform === "string" ? body.source_platform : "Other",
      typeof body.collected_date === "string" ? body.collected_date : now.slice(0, 10),
      rawQuote,
      typeof body.pain_summary === "string" && body.pain_summary.trim() ? body.pain_summary.trim() : auto.pain_summary,
      typeof body.need_category === "string" ? body.need_category : auto.need_category,
      typeof body.segment_code === "string" ? body.segment_code : auto.segment_code,
      typeof body.capital_tier === "string" ? body.capital_tier : "Chưa rõ",
      typeof body.investor_type === "string" ? body.investor_type : "Chưa rõ",
      typeof body.severity === "number" ? body.severity : auto.severity,
      typeof body.existing_solution === "string" ? body.existing_solution : auto.existing_solution,
      body.active_seeking ? 1 : auto.active_seeking ? 1 : 0,
      safeLevel,
      typeof body.hypothesis_id === "string" ? body.hypothesis_id : auto.hypothesis_id,
      typeof body.stance === "string" ? body.stance : auto.stance,
      now
    )
    .run();

  return c.json({ ok: true, id });
});

app.delete("/api/admin/evidences/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM evidences WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

app.post("/api/admin/research/run", async (c) => {
  const body = (await c.req.json()) as {
    mode?: "web_search" | "analyze_paste";
    query?: string;
    raw_items?: Array<{ title?: string; url: string; content: string }>;
  };

  const tavilyKey = getRuntimeSecret(c.env, "TAVILY_API_KEY");
  const geminiKey = getRuntimeSecret(c.env, "GEMINI_API_KEY");

  let inputItems: Array<{ title: string; url: string; content: string }> = [];

  if (body.mode === "web_search") {
    if (!tavilyKey) {
      return c.json(
        {
          ok: false,
          needsKey: "TAVILY_API_KEY",
          error:
            "Chưa cấu hình TAVILY_API_KEY để AI tự tìm kiếm công khai trên web. Bạn vẫn có thể dán link & nội dung thảo luận thật ở chế độ 'Phân tích dữ liệu dán vào'.",
        },
        400
      );
    }
    const query =
      typeof body.query === "string" && body.query.trim()
        ? body.query.trim()
        : "tư vấn đầu tư chứng khoán mất phương hướng quản trị vốn Việt Nam";
    inputItems = await searchPublicDiscussionsWithTavily(query, tavilyKey);
  } else {
    inputItems = (body.raw_items ?? [])
      .filter((i) => i.url?.trim() && i.content?.trim())
      .map((i) => ({
        title: i.title?.trim() || "Thảo luận thu thập",
        url: i.url.trim(),
        content: i.content.trim(),
      }));
  }

  if (inputItems.length === 0) {
    return c.json({ ok: false, error: "Không có dữ liệu đầu vào hợp lệ để phân tích." }, 400);
  }

  const { drafts, mode } = await analyzeWithGeminiOrFallback({
    items: inputItems,
    geminiApiKey: geminiKey,
  });

  const now = new Date().toISOString();
  const stmt = c.env.DB.prepare(
    `INSERT INTO evidences (
      id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
      need_category, segment_code, capital_tier, investor_type, severity,
      existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
      verification_status, http_status, verification_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, '', ?)`
  );

  await c.env.DB.batch(
    drafts.map((d) =>
      stmt.bind(
        crypto.randomUUID(),
        d.title,
        d.source_url,
        d.source_platform,
        now.slice(0, 10),
        d.raw_quote,
        d.pain_summary,
        d.need_category,
        d.segment_code,
        d.capital_tier,
        d.investor_type,
        d.severity,
        d.existing_solution,
        d.active_seeking ? 1 : 0,
        d.evidence_level,
        d.hypothesis_id,
        d.stance,
        now
      )
    )
  );

  return c.json({ ok: true, inserted: drafts.length, analyzerMode: mode });
});

// ========================
// VERIFICATION LOOP (Loop 1 & Loop 3)
// ========================

app.post("/api/admin/evidences/verify-sources", async (c) => {
  const { results: allRows } = await c.env.DB.prepare(
    "SELECT id, source_url, raw_quote, verification_status FROM evidences ORDER BY created_at ASC"
  ).all<{ id: string; source_url: string; raw_quote: string; verification_status: string }>();

  const seenUrls = new Set<string>();
  const pendingRows: Array<{ id: string; source_url: string; raw_quote: string; isDuplicate: boolean }> = [];

  for (const row of allRows) {
    const normalizedUrl = row.source_url.trim().toLowerCase();
    const isDup = seenUrls.has(normalizedUrl);
    seenUrls.add(normalizedUrl);
    if (row.verification_status === "pending") {
      pendingRows.push({
        id: row.id,
        source_url: row.source_url,
        raw_quote: row.raw_quote,
        isDuplicate: isDup,
      });
    }
  }

  // Verify up to 15 pending sources per batch to stay well within Worker subrequest limits
  const batch = pendingRows.slice(0, 15);
  const outcomes = await Promise.all(batch.map((item) => verifySingleEvidenceSource(item)));

  if (outcomes.length > 0) {
    const stmt = c.env.DB.prepare(
      "UPDATE evidences SET verification_status = ?, http_status = ?, verification_note = ? WHERE id = ?"
    );
    await c.env.DB.batch(
      outcomes.map((o) => stmt.bind(o.verification_status, o.http_status, o.verification_note, o.id))
    );
  }

  return c.json({ ok: true, checked: outcomes.length, remainingPending: Math.max(0, pendingRows.length - outcomes.length) });
});

app.get("/api/admin/hypotheses", async (c) => {
  const [hyps, counts] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM hypotheses ORDER BY id ASC").all(),
    c.env.DB.prepare(
      `SELECT hypothesis_id, stance, verification_status, COUNT(*) as cnt
       FROM evidences
       WHERE hypothesis_id IS NOT NULL
       GROUP BY hypothesis_id, stance, verification_status`
    ).all<{ hypothesis_id: string; stance: string; verification_status: string; cnt: number }>(),
  ]);

  const enriched = hyps.results.map((h) => {
    const id = String(h.id);
    const matching = counts.results.filter((r) => r.hypothesis_id === id && r.verification_status === "verified");
    const supportingVerified = matching
      .filter((r) => r.stance === "supporting")
      .reduce((acc, r) => acc + r.cnt, 0);
    const contradictingVerified = matching
      .filter((r) => r.stance === "contradicting")
      .reduce((acc, r) => acc + r.cnt, 0);
    return {
      ...h,
      supportingVerified,
      contradictingVerified,
      verificationGatePassed: supportingVerified >= 1 && contradictingVerified >= 1,
    };
  });

  return c.json({ ok: true, hypotheses: enriched });
});

app.patch("/api/admin/hypotheses/:id", async (c) => {
  const id = c.req.param("id");
  const body = (await c.req.json()) as {
    status?: string;
    confidence?: string;
    unknowns?: string;
    next_experiment?: string;
  };

  if (body.status === "supported") {
    const counts = await c.env.DB.prepare(
      `SELECT stance, COUNT(*) as cnt FROM evidences
       WHERE hypothesis_id = ? AND verification_status = 'verified'
       GROUP BY stance`
    )
      .bind(id)
      .all<{ stance: string; cnt: number }>();

    const sup = counts.results.find((r) => r.stance === "supporting")?.cnt ?? 0;
    const con = counts.results.find((r) => r.stance === "contradicting")?.cnt ?? 0;
    if (sup < 1 || con < 1) {
      return c.json(
        {
          ok: false,
          error:
            "VERIFICATION.md (Loop 3): Không thể kết luận giả thuyết 'Đạt/Ủng hộ' khi chưa có tối thiểu 1 bằng chứng ủng hộ VÀ 1 bằng chứng phản bác đã xác minh.",
        },
        400
      );
    }
  }

  await c.env.DB.prepare(
    "UPDATE hypotheses SET status = COALESCE(?, status), confidence = COALESCE(?, confidence), unknowns = COALESCE(?, unknowns), next_experiment = COALESCE(?, next_experiment), updated_at = ? WHERE id = ?"
  )
    .bind(
      body.status ?? null,
      body.confidence ?? null,
      body.unknowns ?? null,
      body.next_experiment ?? null,
      new Date().toISOString(),
      id
    )
    .run();

  return c.json({ ok: true });
});

// ========================
// COMPETITORS (Phase 3)
// ========================

app.get("/api/admin/competitors", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM competitors ORDER BY created_at DESC").all();
  return c.json({ ok: true, competitors: results });
});

app.post("/api/admin/competitors", async (c) => {
  const body = (await c.req.json()) as Record<string, string>;
  if (!body.name?.trim() || !body.product?.trim()) {
    return c.json({ ok: false, error: "Cần nhập tên đối thủ và sản phẩm." }, 400);
  }
  const id = crypto.randomUUID();
  await c.env.DB.prepare(
    `INSERT INTO competitors (id, name, category, product, public_price, target_customer, value_promise, differentiator, limitations, source_url, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.name.trim(),
      body.category || "Khác",
      body.product.trim(),
      body.public_price || "Không công khai",
      body.target_customer || "Nhà đầu tư cá nhân",
      body.value_promise || "",
      body.differentiator || "",
      body.limitations || "",
      body.source_url || "",
      new Date().toISOString()
    )
    .run();
  return c.json({ ok: true, id });
});

app.delete("/api/admin/competitors/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM competitors WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

// ========================
// FUNNEL LEADS (Phase 4)
// ========================

app.get("/api/admin/leads", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM funnel_leads ORDER BY created_at DESC").all();
  return c.json({ ok: true, leads: results });
});

app.patch("/api/admin/leads/:id", async (c) => {
  const id = c.req.param("id");
  const body = (await c.req.json()) as { stage?: string; paid_amount_vnd?: number; notes?: string };
  const allowedStages = ["reached", "responded", "discovery", "booked", "paid", "satisfied"];
  if (body.stage && !allowedStages.includes(body.stage)) {
    return c.json({ ok: false, error: "Giai đoạn phễu không hợp lệ." }, 400);
  }

  const now = new Date().toISOString();
  await c.env.DB.prepare(
    "UPDATE funnel_leads SET stage = COALESCE(?, stage), paid_amount_vnd = COALESCE(?, paid_amount_vnd), notes = COALESCE(?, notes), updated_at = ? WHERE id = ?"
  )
    .bind(
      body.stage ?? null,
      typeof body.paid_amount_vnd === "number" ? body.paid_amount_vnd : null,
      typeof body.notes === "string" ? body.notes : null,
      now,
      id
    )
    .run();

  // If lead actually paid, log a verified E5 evidence automatically!
  if ((body.stage === "paid" || body.stage === "satisfied") && (body.paid_amount_vnd ?? 0) > 0) {
    const lead = await c.env.DB.prepare("SELECT * FROM funnel_leads WHERE id = ?").bind(id).first<{
      full_name: string;
      offer_slug: string;
      segment_guess: string;
      capital_tier: string;
      last_difficulty: string;
    }>();
    if (lead) {
      const existingE5 = await c.env.DB.prepare(
        "SELECT id FROM evidences WHERE source_url = ? AND evidence_level = 'E5'"
      )
        .bind(`offer://${lead.offer_slug}/${id}`)
        .first();
      if (!existingE5) {
        await c.env.DB.prepare(
          `INSERT INTO evidences (
            id, title, source_url, source_platform, collected_date, raw_quote, pain_summary,
            need_category, segment_code, capital_tier, investor_type, severity,
            existing_solution, active_seeking, evidence_level, hypothesis_id, stance,
            verification_status, http_status, verification_note, created_at
          ) VALUES (?, ?, ?, 'OfferTest', ?, ?, ?, 'Quản trị rủi ro', ?, ?, 'Bán thời gian', 5, 'Thử nghiệm 1:1', 1, 'E5', 'H3', 'supporting', 'verified', 200, ?, ?)`
        )
          .bind(
            crypto.randomUUID(),
            `[E5 Thanh toán thật] ${lead.offer_slug.toUpperCase()} - ${lead.full_name}`,
            `offer://${lead.offer_slug}/${id}`,
            now.slice(0, 10),
            `Khách hàng đã thanh toán ${body.paid_amount_vnd}đ cho ${lead.offer_slug}. Vấn đề: ${lead.last_difficulty}`,
            `Thanh toán ${body.paid_amount_vnd}đ cho giải pháp ${lead.offer_slug}`,
            lead.segment_guess,
            lead.capital_tier,
            `Bằng chứng E5 xác thực từ thanh toán thực tế (${body.paid_amount_vnd}đ).`,
            now
          )
          .run();
      }
    }
  }

  return c.json({ ok: true });
});

// ========================
// FINAL DECISION (Phase 5) & EXPORT
// ========================

app.get("/api/admin/decision", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM segment_scores ORDER BY segment_code ASC").all();
  return c.json({ ok: true, segments: results });
});

app.put("/api/admin/decision/:segmentCode", async (c) => {
  const code = c.req.param("segmentCode");
  const body = (await c.req.json()) as Record<string, unknown>;
  const clamp = (v: unknown) => (typeof v === "number" ? Math.min(5, Math.max(0, Math.round(v))) : 0);

  await c.env.DB.prepare(
    `UPDATE segment_scores SET
      pain_score = ?, frequency_score = ?, urgency_score = ?, wtp_score = ?,
      reachability_score = ?, delivery_score = ?, retention_score = ?,
      decision = ?, rationale = ?, updated_at = ?
     WHERE segment_code = ?`
  )
    .bind(
      clamp(body.pain_score),
      clamp(body.frequency_score),
      clamp(body.urgency_score),
      clamp(body.wtp_score),
      clamp(body.reachability_score),
      clamp(body.delivery_score),
      clamp(body.retention_score),
      typeof body.decision === "string" ? body.decision : "PENDING",
      typeof body.rationale === "string" ? body.rationale : "",
      new Date().toISOString(),
      code
    )
    .run();

  return c.json({ ok: true });
});

app.get("/api/admin/export/markdown", async (c) => {
  const [hyps, evs, comps, leads, segs] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM hypotheses ORDER BY id ASC").all(),
    c.env.DB.prepare("SELECT * FROM evidences ORDER BY evidence_level DESC, created_at DESC").all(),
    c.env.DB.prepare("SELECT * FROM competitors ORDER BY created_at DESC").all(),
    c.env.DB.prepare("SELECT * FROM funnel_leads ORDER BY created_at DESC").all(),
    c.env.DB.prepare("SELECT * FROM segment_scores ORDER BY segment_code ASC").all(),
  ]);

  const paidCount = leads.results.filter((l) => l.stage === "paid" || l.stage === "satisfied").length;
  const totalRev = leads.results.reduce((acc, l) => acc + Number(l.paid_amount_vnd || 0), 0);

  const md = [
    `# BÁO CÁO NGHIÊN CỨU & KIỂM CHỨNG THỊ TRƯỜNG`,
    `Ngày xuất: ${new Date().toISOString()}`,
    ``,
    `## 1. Tóm tắt bằng chứng (Evidence Vault)`,
    `- Tổng số bản ghi bằng chứng: ${evs.results.length}`,
    `- Số bản ghi đã xác minh nguồn (Loop 1): ${evs.results.filter((e) => e.verification_status === "verified").length}`,
    `- Số bằng chứng E4/E5 (trả phí): ${evs.results.filter((e) => e.evidence_level === "E4" || e.evidence_level === "E5").length}`,
    ``,
    `## 2. Kết quả Phễu Thương mại (Phase 4)`,
    `- Tổng phản hồi: ${leads.results.length}`,
    `- Số người thanh toán thực tế (E5): ${paidCount}`,
    `- Tổng doanh thu thử nghiệm: ${totalRev.toLocaleString("vi-VN")}đ`,
    ``,
    `## 3. Kiểm chứng Giả thuyết (H1–H5)`,
    ...hyps.results.map(
      (h) => `- **${h.id}** [${h.status} | tin cậy: ${h.confidence}]: ${h.statement}\n  - Chưa biết: ${h.unknowns}`
    ),
    ``,
    `## 4. Đối thủ & Giải pháp thay thế (${comps.results.length})`,
    ...comps.results.map(
      (cp) => `- **${cp.name}** (${cp.category}) — Giá: ${cp.public_price} | Hạn chế: ${cp.limitations}`
    ),
    ``,
    `## 5. Quyết định theo Phân khúc (Phase 5)`,
    ...segs.results.map(
      (s) =>
        `- **Nhóm ${s.segment_code} (${s.segment_name})**: Kết luận **${s.decision}** — ${s.rationale}`
    ),
  ].join("\n");

  return new Response(md, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="final_market_report.md"',
    },
  });
});

app.get("/api/admin/export/csv", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM evidences ORDER BY created_at DESC").all();
  const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const header = [
    "id",
    "collected_date",
    "source_platform",
    "source_url",
    "segment_code",
    "need_category",
    "evidence_level",
    "stance",
    "verification_status",
    "pain_summary",
    "raw_quote",
  ].join(",");

  const rows = results.map((r) =>
    [
      r.id,
      r.collected_date,
      r.source_platform,
      r.source_url,
      r.segment_code,
      r.need_category,
      r.evidence_level,
      r.stance,
      r.verification_status,
      r.pain_summary,
      r.raw_quote,
    ]
      .map(escapeCsv)
      .join(",")
  );

  return new Response([header, ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="market_discussion.csv"',
    },
  });
});

// Fallback for non-API requests handled by Workers Static Assets
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
