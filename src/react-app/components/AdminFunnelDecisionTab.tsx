import { useState } from "react";
import { Download, TrendingUp } from "lucide-react";
import { apiFetch } from "../api";
import type { FunnelLead, OverviewData, SegmentScore } from "../types";

interface AdminFunnelDecisionTabProps {
  leads: FunnelLead[];
  segments: SegmentScore[];
  overview: OverviewData | null;
  onRefresh: () => Promise<void>;
}

const STAGES: Array<{ key: FunnelLead["stage"]; label: string }> = [
  { key: "responded", label: "Đã phản hồi" },
  { key: "discovery", label: "Trao đổi nhu cầu" },
  { key: "booked", label: "Đã đặt lịch" },
  { key: "paid", label: "Đã thanh toán (E5)" },
  { key: "satisfied", label: "Hài lòng & Giới thiệu" },
];

export function AdminFunnelDecisionTab({
  leads,
  segments,
  overview,
  onRefresh,
}: AdminFunnelDecisionTabProps) {
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUpdateLead = async (
    id: string,
    stage: FunnelLead["stage"],
    paidAmount: number
  ) => {
    setSavingId(id);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/leads/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ stage, paid_amount_vnd: paidAmount }),
      });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi cập nhật phễu.");
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveSegment = async (seg: SegmentScore) => {
    setSavingId(seg.segment_code);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/decision/${seg.segment_code}`, {
        method: "PUT",
        body: JSON.stringify(seg),
      });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi lưu điểm phân khúc.");
    } finally {
      setSavingId(null);
    }
  };

  const paidLeads = leads.filter((l) => l.stage === "paid" || l.stage === "satisfied");
  const totalRevenue = leads.reduce((acc, l) => acc + (l.paid_amount_vnd || 0), 0);

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Export bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Xuất dữ liệu nghiên cứu chuẩn Spec
          </h3>
          <p className="text-xs text-slate-600">
            Tải về báo cáo tổng hợp <code className="font-mono">final_market_report.md</code> hoặc{" "}
            <code className="font-mono">market_discussion.csv</code> trực tiếp từ dữ liệu thật trong D1.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/admin/export/markdown"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Tải final_market_report.md
          </a>
          <a
            href="/api/admin/export/csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Tải market_discussion.csv
          </a>
        </div>
      </div>

      {/* Phase 4: Commercial Funnel */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Phase 4 &amp; Loop 4: Phễu Thử Nghiệm Thương Mại (Đo từ dữ liệu thật)
            </h3>
            <p className="text-xs text-slate-600">
              Khi chuyển khách hàng sang trạng thái &ldquo;Đã thanh toán&rdquo; kèm số tiền thực thu, hệ thống tự động tạo bằng chứng E5.
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="text-slate-500">
              Lượt xem Landing Page: <strong>{overview?.totalViews ?? 0}</strong> · Phản hồi:{" "}
              <strong>{leads.length}</strong> · Thanh toán E5: <strong>{paidLeads.length}</strong>
            </p>
            <p className="font-bold text-emerald-700">
              Doanh thu thử nghiệm thực tế: {totalRevenue.toLocaleString("vi-VN")}đ
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {leads.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Chưa có khách hàng nào gửi hồ sơ từ trang Public. Hãy chia sẻ link <code className="font-mono">/goi-a</code>, <code className="font-mono">/goi-b</code>, <code className="font-mono">/goi-c</code> để bắt đầu đo phễu!
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {leads.map((lead) => (
                <LeadRow
                  key={lead.id}
                  lead={lead}
                  saving={savingId === lead.id}
                  onSave={handleUpdateLead}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Phase 5: 7-Criteria Decision Scorecard */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Phase 5 &amp; Loop 5: Bảng chấm điểm Quyết định theo Phân khúc (A–F)
          </h3>
          <p className="text-xs text-slate-600">
            Chấm điểm 1–5 theo 7 tiêu chí chuẩn PLAN.md (Mức độ đau, Tần suất, Cấp thiết, Chi trả, Tiếp cận, Khả năng giao kết quả, Mua lại/Giới thiệu).
          </p>
        </div>

        <div className="grid gap-4">
          {segments.map((seg) => (
            <SegmentScoreCard
              key={seg.segment_code}
              segment={seg}
              saving={savingId === seg.segment_code}
              onSave={handleSaveSegment}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function LeadRow({
  lead,
  saving,
  onSave,
}: {
  lead: FunnelLead;
  saving: boolean;
  onSave: (id: string, stage: FunnelLead["stage"], paidAmount: number) => Promise<void>;
}) {
  const [stage, setStage] = useState<FunnelLead["stage"]>(lead.stage);
  const [amount, setAmount] = useState<number>(lead.paid_amount_vnd);

  return (
    <div className="p-5 text-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="rounded bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700 uppercase">
            {lead.offer_slug}
          </span>
          <span className="ml-2 text-sm font-bold text-slate-900">{lead.full_name}</span>
          <span className="ml-2 text-slate-500">· {lead.contact_channel}</span>
          <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-slate-700">
            Nhóm {lead.segment_guess} · {lead.capital_tier}
          </span>
          <span className="ml-2 text-slate-400">Nguồn: {lead.utm_source}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as FunnelLead["stage"])}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-semibold"
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            step={100000}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value) || 0)}
            placeholder="Số tiền đã thu (VNĐ)"
            className="w-32 rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(lead.id, stage, amount)}
            className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Đang lưu..." : "Cập nhật"}
          </button>
        </div>
      </div>

      <div className="grid gap-2 rounded-xl bg-slate-50 p-3 text-slate-700 sm:grid-cols-3">
        <p>
          <strong>Khó khăn:</strong> {lead.last_difficulty}
        </p>
        <p>
          <strong>Đã trả phí trước đây:</strong> {lead.past_paid_solution} ({lead.why_unsatisfied})
        </p>
        <p>
          <strong>Lý do thuê tư vấn:</strong> {lead.hiring_trigger} ({lead.preferred_format})
        </p>
      </div>
    </div>
  );
}

function SegmentScoreCard({
  segment,
  saving,
  onSave,
}: {
  segment: SegmentScore;
  saving: boolean;
  onSave: (seg: SegmentScore) => Promise<void>;
}) {
  const [draft, setDraft] = useState<SegmentScore>(segment);

  const totalScore =
    draft.pain_score +
    draft.frequency_score +
    draft.urgency_score +
    draft.wtp_score +
    draft.reachability_score +
    draft.delivery_score +
    draft.retention_score;

  const fields: Array<{ key: keyof SegmentScore; label: string }> = [
    { key: "pain_score", label: "1. Mức độ đau" },
    { key: "frequency_score", label: "2. Tần suất" },
    { key: "urgency_score", label: "3. Cấp thiết" },
    { key: "wtp_score", label: "4. Khả năng chi trả" },
    { key: "reachability_score", label: "5. Tiếp cận" },
    { key: "delivery_score", label: "6. Tạo kết quả" },
    { key: "retention_score", label: "7. Mua lại/GT" },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
            Nhóm {draft.segment_code}
          </span>
          <span className="ml-2 text-sm font-bold text-slate-900">{draft.segment_name}</span>
          <span className="ml-2 text-xs font-semibold text-indigo-700">
            Tổng điểm: {totalScore}/35
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={draft.decision}
            onChange={(e) =>
              setDraft({ ...draft, decision: e.target.value as SegmentScore["decision"] })
            }
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold"
          >
            <option value="PENDING">PENDING (Đang nghiên cứu)</option>
            <option value="CONTINUE">CONTINUE (Tiếp tục làm dịch vụ)</option>
            <option value="MODIFY">MODIFY (Điều chỉnh gói/giá)</option>
            <option value="STOP">STOP (Dừng phân khúc này)</option>
          </select>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(draft)}
            className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? "Đang lưu..." : "Lưu đánh giá"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
        {fields.map((f) => (
          <div key={f.key} className="rounded-xl bg-slate-50 p-2 text-xs">
            <label className="block text-[11px] font-medium text-slate-600">{f.label}</label>
            <input
              type="number"
              min={0}
              max={5}
              value={Number(draft[f.key])}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  [f.key]: Math.min(5, Math.max(0, Number(e.target.value) || 0)),
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
            />
          </div>
        ))}
      </div>

      <input
        type="text"
        value={draft.rationale}
        onChange={(e) => setDraft({ ...draft, rationale: e.target.value })}
        placeholder="Cơ sở bằng chứng cho kết luận CONTINUE / MODIFY / STOP..."
        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
      />
    </div>
  );
}
