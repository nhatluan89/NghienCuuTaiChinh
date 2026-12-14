import { classifyDiscussionText, type EvidenceLevel } from "./classifier";

export interface ResearchItemDraft {
  title: string;
  source_url: string;
  source_platform: string;
  raw_quote: string;
  pain_summary: string;
  need_category: string;
  segment_code: "A" | "B" | "C" | "D" | "E" | "F";
  capital_tier: string;
  investor_type: string;
  severity: number;
  existing_solution: string;
  active_seeking: boolean;
  evidence_level: EvidenceLevel;
  hypothesis_id: "H1" | "H2" | "H3" | "H4" | "H5";
  stance: "supporting" | "contradicting" | "neutral";
}

interface TavilyResult {
  title?: string;
  url?: string;
  content?: string;
}

function detectPlatform(url: string): string {
  const lower = url.toLowerCase();
  if (lower.includes("facebook.com")) return "Facebook";
  if (lower.includes("reddit.com")) return "Reddit";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "YouTube";
  if (lower.includes("tiktok.com")) return "TikTok";
  if (lower.includes("f319") || lower.includes("fireant") || lower.includes("voz")) return "Forum";
  return "Other";
}

export async function searchPublicDiscussionsWithTavily(
  query: string,
  tavilyApiKey: string
): Promise<Array<{ title: string; url: string; content: string }>> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: tavilyApiKey,
      query,
      search_depth: "basic",
      max_results: 8,
      include_answer: false,
    }),
  });
  if (!res.ok) {
    throw new Error(`Tavily search failed (${res.status})`);
  }
  const data = (await res.json()) as { results?: TavilyResult[] };
  return (data.results ?? [])
    .filter((r) => Boolean(r.url && r.content))
    .map((r) => ({
      title: r.title ?? "Thảo luận công khai",
      url: r.url ?? "",
      content: r.content ?? "",
    }));
}

export async function analyzeWithGeminiOrFallback(params: {
  items: Array<{ title: string; url: string; content: string }>;
  geminiApiKey?: string;
}): Promise<{ drafts: ResearchItemDraft[]; mode: "gemini" | "rule_based" }> {
  if (!params.geminiApiKey) {
    const drafts = params.items.map((item) => {
      const c = classifyDiscussionText(item.content);
      return {
        title: item.title,
        source_url: item.url,
        source_platform: detectPlatform(item.url),
        raw_quote: item.content.slice(0, 600),
        pain_summary: c.pain_summary,
        need_category: c.need_category,
        segment_code: c.segment_code,
        capital_tier: "Chưa rõ",
        investor_type: "Chưa rõ",
        severity: c.severity,
        existing_solution: c.existing_solution,
        active_seeking: c.active_seeking,
        evidence_level: c.evidence_level,
        hypothesis_id: c.hypothesis_id,
        stance: c.stance,
      };
    });
    return { drafts, mode: "rule_based" };
  }

  const prompt = `Bạn là Senior Market Research Analyst theo đúng AGENTS.md.
Nhiệm vụ: Phân tích danh sách thảo luận công khai dưới đây về đầu tư chứng khoán tại Việt Nam.
QUY TẮC NGHIÊM NGẶT:
- Không bịa số liệu, không tạo quote không có trong dữ liệu đầu vào.
- Chỉ gắn E0..E4 (E1: 1 người nêu vấn đề; E2: nhiều người lặp lại; E3: chủ động tìm giải pháp trả phí; E4: đã từng trả tiền cho giải pháp tương tự). Không được gắn E5.
- Luôn kiểm tra xem đoạn thảo luận đó ủng hộ (supporting) hay phản bác (contradicting) giả thuyết H1..H5.

Đầu vào JSON:
${JSON.stringify(params.items)}

Trả về JSON array các object có đúng các trường:
title, source_url, raw_quote, pain_summary, need_category (1 trong: Quản trị vốn, Phân bổ tài sản, Phân tích thị trường, Tâm lý đầu tư, Quản trị rủi ro, Bảo toàn lợi nhuận, Thiếu thời gian nghiên cứu), segment_code (A|B|C|D|E|F), capital_tier (Nhỏ|Trung bình|Lớn|Chưa rõ), investor_type (Bán thời gian|Toàn thời gian|Chưa rõ), severity (1-5), existing_solution, active_seeking (boolean), evidence_level (E0|E1|E2|E3|E4), hypothesis_id (H1|H2|H3|H4|H5), stance (supporting|contradicting|neutral).`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      params.geminiApiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API failed (${res.status})`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
  const parsed = JSON.parse(text) as Array<Partial<ResearchItemDraft>>;

  const drafts: ResearchItemDraft[] = parsed.map((row, idx) => {
    const fallbackItem = params.items[idx] ?? params.items[0];
    const fallback = classifyDiscussionText(row.raw_quote ?? fallbackItem?.content ?? "");
    const safeLevel: EvidenceLevel =
      row.evidence_level && ["E0", "E1", "E2", "E3", "E4"].includes(row.evidence_level)
        ? row.evidence_level
        : fallback.evidence_level;

    return {
      title: row.title ?? fallbackItem?.title ?? "Thảo luận",
      source_url: row.source_url ?? fallbackItem?.url ?? "",
      source_platform: detectPlatform(row.source_url ?? fallbackItem?.url ?? ""),
      raw_quote: (row.raw_quote ?? fallbackItem?.content ?? "").slice(0, 600),
      pain_summary: row.pain_summary ?? fallback.pain_summary,
      need_category: row.need_category ?? fallback.need_category,
      segment_code: row.segment_code ?? fallback.segment_code,
      capital_tier: row.capital_tier ?? "Chưa rõ",
      investor_type: row.investor_type ?? "Chưa rõ",
      severity: typeof row.severity === "number" ? Math.min(5, Math.max(1, row.severity)) : fallback.severity,
      existing_solution: row.existing_solution ?? fallback.existing_solution,
      active_seeking: Boolean(row.active_seeking ?? fallback.active_seeking),
      evidence_level: safeLevel,
      hypothesis_id: row.hypothesis_id ?? fallback.hypothesis_id,
      stance: row.stance ?? fallback.stance,
    };
  });

  return { drafts, mode: "gemini" };
}
