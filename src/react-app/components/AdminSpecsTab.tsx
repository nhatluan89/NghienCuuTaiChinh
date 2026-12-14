import { useState } from "react";
import { CheckSquare, FileText, Save } from "lucide-react";
import { apiFetch } from "../api";
import type { PlanTask, SpecDoc } from "../types";

interface AdminSpecsTabProps {
  specs: SpecDoc[];
  tasks: PlanTask[];
  onRefresh: () => Promise<void>;
}

export function AdminSpecsTab({ specs, tasks, onRefresh }: AdminSpecsTabProps) {
  const [activeSpecId, setActiveSpecId] = useState<string>(specs[0]?.id ?? "SPEC");
  const currentSpec = specs.find((s) => s.id === activeSpecId) ?? specs[0];
  const [content, setContent] = useState<string>(currentSpec?.content ?? "");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSelectSpec = (doc: SpecDoc) => {
    setActiveSpecId(doc.id);
    setContent(doc.content);
    setSavedMsg(null);
  };

  const handleSaveSpec = async () => {
    if (!currentSpec) return;
    setSaving(true);
    setSavedMsg(null);
    await apiFetch(`/api/admin/specs/${currentSpec.id}`, {
      method: "PUT",
      body: JSON.stringify({ content }),
    });
    await onRefresh();
    setSaving(false);
    setSavedMsg(`Đã lưu ${currentSpec.id} (phiên bản mới).`);
  };

  const handleToggleTask = async (id: string, status: PlanTask["status"]) => {
    await apiFetch(`/api/admin/plan/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 4 Spec Layers */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FileText className="h-4 w-4 text-indigo-600" />
            4 Lớp Spec Điều Khiển Hệ Thống
          </h3>
          {currentSpec && (
            <span className="text-xs text-slate-500">v{currentSpec.version}</span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {specs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => handleSelectSpec(doc)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                doc.id === activeSpecId
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {doc.id}
            </button>
          ))}
        </div>

        <textarea
          rows={14}
          value={content || currentSpec?.content || ""}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs leading-relaxed focus:border-indigo-500 focus:outline-none"
        />

        <div className="flex items-center justify-between">
          <span className="text-xs text-emerald-700">{savedMsg}</span>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveSpec}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Đang lưu..." : "Cập nhật Spec"}
          </button>
        </div>
      </div>

      {/* PLAN.md 5 Phases Checklist */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <CheckSquare className="h-4 w-4 text-emerald-600" />
          Tiến độ 5 Phase (PLAN.md)
        </h3>
        <div className="max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
          {tasks.map((t) => (
            <div
              key={t.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-600">
                  {t.phase_name} · Task {t.id}
                </p>
                <p className="mt-0.5 font-semibold text-slate-900">{t.title}</p>
                <p className="mt-0.5 text-slate-600">{t.description}</p>
                <p className="mt-1 text-[11px] text-slate-400">Đầu ra: {t.output_target}</p>
              </div>
              <select
                value={t.status}
                onChange={(e) => handleToggleTask(t.id, e.target.value as PlanTask["status"])}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold"
              >
                <option value="pending">Chờ làm</option>
                <option value="in_progress">Đang làm</option>
                <option value="done">Hoàn thành</option>
                <option value="blocked">Thiếu dữ liệu</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
