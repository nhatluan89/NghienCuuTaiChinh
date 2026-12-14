import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { apiFetch } from "../api";
import type { Evidence } from "../types";

interface AdminResearchTabProps {
  evidences: Evidence[];
  hasGemini: boolean;
  hasTavily: boolean;
  onRefresh: () => Promise<void>;
}

const LEVEL_COLORS: Record<string, string> = {
  E0: "bg-slate-100 text-slate-700",
  E1: "bg-sky-100 text-sky-800",
  E2: "bg-indigo-100 text-indigo-800",
  E3: "bg-amber-100 text-amber-800",
  E4: "bg-purple-100 text-purple-800",
  E5: "bg-emerald-100 text-emerald-800",
};

const VERIFY_BADGES: Record<string, { label: string; cls: string }> = {
  pending: { label: "Chờ kiểm tra", cls: "bg-slate-100 text-slate-700" },
  verified: { label: "Đã xác minh", cls: "bg-emerald-100 text-emerald-800" },
  unverifiable: { label: "Chưa xác minh được", cls: "bg-amber-100 text-amber-800" },
  duplicate: { label: "Trùng lặp", cls: "bg-rose-100 text-rose-800" },
  promo: { label: "Tin quảng cáo (Loại)", cls: "bg-rose-100 text-rose-800" },
};

export function AdminResearchTab({
  evidences,
  hasGemini,
  hasTavily,
  onRefresh,
}: AdminResearchTabProps) {
  const [searchQuery, setSearchQuery] = useState(
    "tư vấn đầu tư chứng khoán mất phương hướng quản trị vốn"
  );
  const [pasteInput, setPasteInput] = useState("");
  const [singleForm, setSingleForm] = useState({
    source_url: "",
    source_platform: "Facebook",
    raw_quote: "",
    evidence_level: "E1",
    hypothesis_id: "H1",
    stance: "supporting",
    segment_code: "B",
    capital_tier: "Chưa rõ",
  });

  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterLevel, setFilterLevel] = useState<string>("ALL");

  const handleRunWebSearch = async () => {
    setBusyMsg("AI đang tìm kiếm thảo luận công khai...");
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; inserted: number; analyzerMode: string }>(
        "/api/admin/research/run",
        {
          method: "POST",
          body: JSON.stringify({ mode: "web_search", query: searchQuery }),
        }
      );
      setStatusMsg(
        `Đã thu thập và phân loại ${res.inserted} bằng chứng (Chế độ: ${res.analyzerMode}). Hãy chạy Bước Xác Minh Nguồn!`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi chạy tìm kiếm.");
    } finally {
      setBusyMsg(null);
    }
  };

  const handleAnalyzePaste = async () => {
    const lines = pasteInput
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setErrorMsg("Hãy dán ít nhất 1 dòng theo định dạng: URL | Nội dung thảo luận");
      return;
    }

    const raw_items = lines.map((line, idx) => {
      const sep = line.indexOf("|");
      if (sep > 0) {
        return {
          title: `Thảo luận #${idx + 1}`,
          url: line.slice(0, sep).trim(),
          content: line.slice(sep + 1).trim(),
        };
      }
      return {
        title: `Ghi chú thảo luận #${idx + 1}`,
        url: `interview://manual-${Date.now()}-${idx}`,
        content: line,
      };
    });

    setBusyMsg("Đang phân tích và gắn nhãn E0–E4...");
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; inserted: number; analyzerMode: string }>(
        "/api/admin/research/run",
        {
          method: "POST",
          body: JSON.stringify({ mode: "analyze_paste", raw_items }),
        }
      );
      setPasteInput("");
      setStatusMsg(`Đã phân tích ${res.inserted} bằng chứng (Chế độ: ${res.analyzerMode}).`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi phân tích dữ liệu.");
    } finally {
      setBusyMsg(null);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyMsg("Đang lưu bằng chứng...");
    setErrorMsg(null);
    try {
      await apiFetch("/api/admin/evidences", {
        method: "POST",
        body: JSON.stringify(singleForm),
      });
      setSingleForm({ ...singleForm, source_url: "", raw_quote: "" });
      setStatusMsg("Đã lưu bằng chứng mới (trạng thái: Chờ kiểm tra nguồn).");
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể thêm bằng chứng.");
    } finally {
      setBusyMsg(null);
    }
  };

  const handleVerifyLoop1 = async () => {
    setBusyMsg("Đang chạy VERIFICATION Loop 1 (Kiểm tra URL sống, trùng lặp & quảng cáo)...");
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; checked: number; remainingPending: number }>(
        "/api/admin/evidences/verify-sources",
        { method: "POST" }
      );
      setStatusMsg(
        `Đã xác minh ${res.checked} nguồn. Còn lại ${res.remainingPending} mục chờ kiểm tra.`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi kiểm tra nguồn.");
    } finally {
      setBusyMsg(null);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin/evidences/${id}`, { method: "DELETE" });
    await onRefresh();
  };

  const filtered = evidences.filter((e) =>
    filterLevel === "ALL" ? true : e.evidence_level === filterLevel
  );

  return (
    <div className="space-y-6">
      {/* Feedback banners */}
      {busyMsg && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-900">
          {busyMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* AI Research & Bulk Analyzer */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card 1: AI Auto Web Search */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Bot className="h-4 w-4 text-indigo-600" />
              AI Tự động tìm thảo luận công khai (Phase 1)
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              Tavily: {hasTavily ? "Đã nối" : "Chưa có key"} · Gemini:{" "}
              {hasGemini ? "Đã nối" : "Rule-based"}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            Chỉ quét nội dung công khai qua Search API, trích xuất URL thật và phân loại theo{" "}
            <code className="font-mono">AGENTS.md</code>.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              placeholder="Từ khóa tìm thảo luận..."
            />
            <button
              type="button"
              onClick={handleRunWebSearch}
              disabled={Boolean(busyMsg)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              Tìm &amp; Phân tích
            </button>
          </div>
          {!hasTavily && (
            <p className="mt-2.5 text-[11px] text-amber-700">
              Mẹo: Khi chưa gắn <code className="font-mono">TAVILY_API_KEY</code>, bạn có thể dán trực
              tiếp bình luận Facebook/YouTube/Reddit vào ô bên cạnh — hệ thống vẫn tự phân loại miễn phí!
            </p>
          )}
        </div>

        {/* Card 2: Bulk paste analyzer */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">
            Phân tích hàng loạt thảo luận bạn thu thập được
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Mỗi dòng 1 thảo luận theo mẫu: <code className="font-mono">https://link-nguon | Nội dung trích dẫn</code>
          </p>
          <textarea
            rows={3}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder={`https://reddit.com/r/... | Mình mới có 500tr nhưng không biết chia tỷ trọng sao cho đỡ rủi ro\nhttps://facebook.com/... | Mình tự học miễn phí trên YouTube là đủ, không cần thuê tư vấn`}
            className="mt-2.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={handleAnalyzePaste}
              disabled={Boolean(busyMsg)}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Phân loại tự động (E0–E4)
            </button>
          </div>
        </div>
      </div>

      {/* Add single evidence manually */}
      <form
        onSubmit={handleAddSingle}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <Plus className="h-4 w-4 text-emerald-600" />
          Nhập 1 bằng chứng cụ thể (hoặc ghi chú phỏng vấn / bằng chứng phản bác)
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-5">
          <input
            required
            type="text"
            value={singleForm.source_url}
            onChange={(e) => setSingleForm({ ...singleForm, source_url: e.target.value })}
            placeholder="URL nguồn (hoặc interview://ten)"
            className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={singleForm.source_platform}
            onChange={(e) => setSingleForm({ ...singleForm, source_platform: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          >
            <option>Facebook</option>
            <option>YouTube</option>
            <option>TikTok</option>
            <option>Reddit</option>
            <option>Forum</option>
            <option>Interview</option>
          </select>
          <select
            value={singleForm.evidence_level}
            onChange={(e) => setSingleForm({ ...singleForm, evidence_level: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          >
            <option value="E1">E1 — 1 người nêu vấn đề</option>
            <option value="E2">E2 — Nhiều người lặp lại</option>
            <option value="E3">E3 — Chủ động tìm giải pháp</option>
            <option value="E4">E4 — Đã trả tiền giải pháp khác</option>
          </select>
          <select
            value={singleForm.stance}
            onChange={(e) => setSingleForm({ ...singleForm, stance: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          >
            <option value="supporting">Ủng hộ giả thuyết</option>
            <option value="contradicting">Phản bác giả thuyết</option>
            <option value="neutral">Trung lập</option>
          </select>
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            required
            type="text"
            value={singleForm.raw_quote}
            onChange={(e) => setSingleForm({ ...singleForm, raw_quote: e.target.value })}
            placeholder="Trích dẫn nguyên văn vấn đề / hành vi trả tiền / ý kiến phản bác..."
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={singleForm.hypothesis_id}
            onChange={(e) => setSingleForm({ ...singleForm, hypothesis_id: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
          >
            <option value="H1">Giả thuyết H1</option>
            <option value="H2">Giả thuyết H2</option>
            <option value="H3">Giả thuyết H3</option>
            <option value="H4">Giả thuyết H4</option>
            <option value="H5">Giả thuyết H5</option>
          </select>
          <button
            type="submit"
            disabled={Boolean(busyMsg)}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Lưu bằng chứng
          </button>
        </div>
      </form>

      {/* Evidence Vault Table + Loop 1 Verification */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Kho Bằng Chứng ({filtered.length} bản ghi)
            </h3>
            <p className="text-xs text-slate-500">
              Phân loại E0–E5 &amp; Kiểm định nguồn theo Loop 1 của VERIFICATION.md
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium"
            >
              <option value="ALL">Tất cả cấp độ</option>
              <option value="E5">E5 (Thanh toán thật)</option>
              <option value="E4">E4 (Trả phí giải pháp khác)</option>
              <option value="E3">E3 (Chủ động tìm kiếm)</option>
              <option value="E2">E2 (Lặp lại độc lập)</option>
              <option value="E1">E1 (1 người nêu)</option>
            </select>
            <button
              type="button"
              onClick={handleVerifyLoop1}
              disabled={Boolean(busyMsg)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Chạy Loop 1: Xác minh Nguồn
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Chưa có bằng chứng nào trong cơ sở dữ liệu. Hãy tìm kiếm công khai hoặc dán thảo luận thật ở trên.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((ev) => {
              const badge = VERIFY_BADGES[ev.verification_status] ?? VERIFY_BADGES.pending;
              return (
                <div key={ev.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          LEVEL_COLORS[ev.evidence_level] ?? "bg-slate-100"
                        }`}
                      >
                        {ev.evidence_level}
                      </span>
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          ev.stance === "contradicting"
                            ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {ev.hypothesis_id} ·{" "}
                        {ev.stance === "contradicting" ? "Phản bác" : "Ủng hộ"}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                        Nhóm {ev.segment_code} · {ev.need_category}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{ev.pain_summary}</p>
                    <p className="text-xs text-slate-600 italic">“{ev.raw_quote}”</p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>Nguồn: {ev.source_platform}</span>
                      <span>Ngày: {ev.collected_date}</span>
                      {ev.source_url.startsWith("http") ? (
                        <a
                          href={ev.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                        >
                          Mở link nguồn <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="font-mono">{ev.source_url}</span>
                      )}
                      {ev.verification_note && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <CheckCircle2 className="h-3 w-3 text-slate-400" />
                          {ev.verification_note}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(ev.id)}
                    className="self-start rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Xóa bằng chứng"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
