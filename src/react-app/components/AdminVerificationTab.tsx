import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { apiFetch } from "../api";
import type { Competitor, Hypothesis } from "../types";

interface AdminVerificationTabProps {
  hypotheses: Hypothesis[];
  competitors: Competitor[];
  onRefresh: () => Promise<void>;
}

export function AdminVerificationTab({
  hypotheses,
  competitors,
  onRefresh,
}: AdminVerificationTabProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compForm, setCompForm] = useState({
    name: "",
    category: "Room VIP",
    product: "",
    public_price: "",
    target_customer: "",
    value_promise: "",
    differentiator: "",
    limitations: "",
    source_url: "",
  });

  const handleUpdateHypothesis = async (
    id: string,
    patch: { status?: string; confidence?: string; unknowns?: string; next_experiment?: string }
  ) => {
    setErrorMsg(null);
    try {
      await apiFetch(`/api/admin/hypotheses/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể cập nhật giả thuyết.");
    }
  };

  const handleAddCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await apiFetch("/api/admin/competitors", {
        method: "POST",
        body: JSON.stringify(compForm),
      });
      setCompForm({
        name: "",
        category: "Room VIP",
        product: "",
        public_price: "",
        target_customer: "",
        value_promise: "",
        differentiator: "",
        limitations: "",
        source_url: "",
      });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi thêm đối thủ.");
    }
  };

  const handleDeleteComp = async (id: string) => {
    await apiFetch(`/api/admin/competitors/${id}`, { method: "DELETE" });
    await onRefresh();
  };

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Loop 3: Hypothesis Challenge */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Loop 3: Phản biện Giả thuyết H1–H5 (VERIFICATION.md)
          </h3>
          <p className="text-xs text-slate-600">
            Hệ thống khóa trạng thái &ldquo;Ủng hộ (Supported)&rdquo; cho đến khi có tối thiểu 1 bằng chứng ủng hộ VÀ 1 bằng chứng phản bác đã xác minh nguồn.
          </p>
        </div>

        <div className="grid gap-4">
          {hypotheses.map((h) => (
            <div key={h.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white">
                      {h.id}
                    </span>
                    {h.verificationGatePassed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đủ 2 chiều bằng chứng
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Chưa đủ bằng chứng 2 chiều
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{h.statement}</p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={h.status}
                    onChange={(e) => handleUpdateHypothesis(h.id, { status: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value="untested">Chưa kiểm chứng</option>
                    <option value="supported">Đạt / Ủng hộ</option>
                    <option value="challenged">Bị bác bỏ</option>
                    <option value="inconclusive">Chưa rõ ràng</option>
                  </select>
                  <select
                    value={h.confidence}
                    onChange={(e) => handleUpdateHypothesis(h.id, { confidence: e.target.value })}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                  >
                    <option value="low">Tin cậy: Thấp</option>
                    <option value="medium">Tin cậy: Trung bình</option>
                    <option value="high">Tin cậy: Cao</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl bg-emerald-50/70 p-3 text-emerald-900">
                  <span className="font-bold">Ủng hộ đã xác minh:</span> {h.supportingVerified}
                </div>
                <div className="rounded-xl bg-rose-50/70 p-3 text-rose-900">
                  <span className="font-bold">Phản bác đã xác minh:</span> {h.contradictingVerified}
                </div>
              </div>

              <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
                <p>
                  <strong className="text-slate-800">Điều chưa biết:</strong> {h.unknowns}
                </p>
                <p>
                  <strong className="text-slate-800">Thử nghiệm tiếp theo:</strong>{" "}
                  {h.next_experiment}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Phase 3: Competitor Analysis */}
      <section className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Phase 3: Phân tích Đối thủ &amp; Giải pháp thay thế ({competitors.length}/15)
          </h3>
          <p className="text-xs text-slate-600">
            Ghi nhận khóa học, room VIP, môi giới, quản lý quỹ hoặc cộng đồng miễn phí để tìm khoảng trống thị trường.
          </p>
        </div>

        <form
          onSubmit={handleAddCompetitor}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
        >
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Plus className="h-4 w-4 text-indigo-600" />
            Thêm đối thủ / giải pháp thay thế
          </p>
          <div className="grid gap-3 sm:grid-cols-4">
            <input
              required
              type="text"
              value={compForm.name}
              onChange={(e) => setCompForm({ ...compForm, name: e.target.value })}
              placeholder="Tên đơn vị / giải pháp *"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={compForm.category}
              onChange={(e) => setCompForm({ ...compForm, category: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              <option>Room VIP</option>
              <option>Khóa học</option>
              <option>Môi giới</option>
              <option>Quản lý quỹ</option>
              <option>Robo-Advisor</option>
              <option>Cộng đồng miễn phí</option>
              <option>Khác</option>
            </select>
            <input
              required
              type="text"
              value={compForm.product}
              onChange={(e) => setCompForm({ ...compForm, product: e.target.value })}
              placeholder="Sản phẩm chính *"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={compForm.public_price}
              onChange={(e) => setCompForm({ ...compForm, public_price: e.target.value })}
              placeholder="Giá công khai (VD: 2tr/tháng)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={compForm.value_promise}
              onChange={(e) => setCompForm({ ...compForm, value_promise: e.target.value })}
              placeholder="Lời hứa giá trị"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={compForm.limitations}
              onChange={(e) => setCompForm({ ...compForm, limitations: e.target.value })}
              placeholder="Hạn chế / Điểm yếu (VD: Xung đột phí giao dịch)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Lưu đối thủ
            </button>
          </div>
        </form>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {competitors.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              <ShieldAlert className="mx-auto mb-2 h-5 w-5 text-slate-400" />
              Chưa có đối thủ nào được nhập. Mục tiêu Phase 3 là 15 đối thủ / giải pháp thay thế.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {competitors.map((cp) => (
                <div key={cp.id} className="flex items-start justify-between gap-4 px-5 py-3.5 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">
                      {cp.name}{" "}
                      <span className="ml-1.5 rounded bg-slate-100 px-2 py-0.5 font-normal text-slate-600">
                        {cp.category}
                      </span>
                      <span className="ml-2 font-semibold text-indigo-700">{cp.public_price}</span>
                    </p>
                    <p className="mt-1 text-slate-700">
                      <strong>Sản phẩm:</strong> {cp.product} · <strong>Lời hứa:</strong>{" "}
                      {cp.value_promise || "—"}
                    </p>
                    <p className="mt-0.5 text-rose-700">
                      <strong>Hạn chế:</strong> {cp.limitations || "—"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteComp(cp.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
