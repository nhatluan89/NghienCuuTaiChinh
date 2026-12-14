import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  FileCode2,
  LogOut,
  Scale,
  SearchCheck,
  TrendingUp,
} from "lucide-react";
import { apiFetch } from "../api";
import type {
  Competitor,
  Evidence,
  FunnelLead,
  Hypothesis,
  OverviewData,
  PlanTask,
  SegmentScore,
  SpecDoc,
} from "../types";
import { AdminLogin } from "./AdminLogin";
import { AdminResearchTab } from "./AdminResearchTab";
import { AdminVerificationTab } from "./AdminVerificationTab";
import { AdminFunnelDecisionTab } from "./AdminFunnelDecisionTab";
import { AdminSpecsTab } from "./AdminSpecsTab";

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
}

type AdminTab = "research" | "verification" | "funnel" | "specs";

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [usingDefaultPasscode, setUsingDefaultPasscode] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("research");

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [evidences, setEvidences] = useState<Evidence[]>([]);
  const [hypotheses, setHypotheses] = useState<Hypothesis[]>([]);
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [leads, setLeads] = useState<FunnelLead[]>([]);
  const [segments, setSegments] = useState<SegmentScore[]>([]);
  const [specs, setSpecs] = useState<SpecDoc[]>([]);
  const [tasks, setTasks] = useState<PlanTask[]>([]);

  const loadAllData = useCallback(async () => {
    const [ovRes, evRes, hypRes, compRes, leadRes, decRes, specRes, planRes] =
      await Promise.all([
        apiFetch<OverviewData & { ok: boolean }>("/api/admin/overview"),
        apiFetch<{ ok: boolean; evidences: Evidence[] }>("/api/admin/evidences"),
        apiFetch<{ ok: boolean; hypotheses: Hypothesis[] }>("/api/admin/hypotheses"),
        apiFetch<{ ok: boolean; competitors: Competitor[] }>("/api/admin/competitors"),
        apiFetch<{ ok: boolean; leads: FunnelLead[] }>("/api/admin/leads"),
        apiFetch<{ ok: boolean; segments: SegmentScore[] }>("/api/admin/decision"),
        apiFetch<{ ok: boolean; specs: SpecDoc[] }>("/api/admin/specs"),
        apiFetch<{ ok: boolean; tasks: PlanTask[] }>("/api/admin/plan"),
      ]);

    setOverview(ovRes);
    setEvidences(evRes.evidences);
    setHypotheses(hypRes.hypotheses);
    setCompetitors(compRes.competitors);
    setLeads(leadRes.leads);
    setSegments(decRes.segments);
    setSpecs(specRes.specs);
    setTasks(planRes.tasks);
  }, []);

  const checkSession = useCallback(async () => {
    try {
      const res = await apiFetch<{
        ok: boolean;
        authenticated: boolean;
        usingDefaultPasscode: boolean;
      }>("/api/admin/session");
      setAuthenticated(res.authenticated);
      setUsingDefaultPasscode(res.usingDefaultPasscode);
      if (res.authenticated) {
        await loadAllData();
      }
    } finally {
      setAuthChecked(true);
    }
  }, [loadAllData]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const handleLogout = async () => {
    await apiFetch("/api/admin/logout", { method: "POST" });
    setAuthenticated(false);
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-600">
        Đang kiểm tra phiên làm việc...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AdminLogin
        usingDefaultPasscode={usingDefaultPasscode}
        onSuccess={checkSession}
        onBackPublic={() => onNavigate("/")}
      />
    );
  }

  const verifiedCount =
    overview?.verifyStats.find((v) => v.verification_status === "verified")?.cnt ?? 0;
  const e4e5Count =
    overview?.evidencesByLevel
      .filter((e) => e.evidence_level === "E4" || e.evidence_level === "E5")
      .reduce((a, b) => a + b.cnt, 0) ?? 0;
  const doneTasks = overview?.planStats.find((p) => p.status === "done")?.cnt ?? 0;
  const totalTasks = overview?.planStats.reduce((a, b) => a + b.cnt, 0) ?? 0;
  const paidRevenue =
    overview?.funnelStats
      .filter((f) => f.stage === "paid" || f.stage === "satisfied")
      .reduce((a, b) => a + (b.revenue || 0), 0) ?? 0;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Admin Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("/")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Xem trang Public
            </button>
            <div>
              <h1 className="text-sm font-bold text-slate-900">
                Stock Demand Intelligence — Workbench
              </h1>
              <p className="text-[11px] text-slate-500">
                Cloudflare Workers + D1 · Hệ thống Spec-driven Research
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Database className="h-3.5 w-3.5 text-indigo-600" />
              Bằng chứng đã xác minh nguồn
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {verifiedCount} <span className="text-xs font-normal text-slate-500">/ {evidences.length}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Bằng chứng trả phí (E4 / E5)
            </p>
            <p className="mt-1.5 text-2xl font-bold text-emerald-700">{e4e5Count}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <TrendingUp className="h-3.5 w-3.5 text-amber-600" />
              Doanh thu thử nghiệm E5
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {paidRevenue.toLocaleString("vi-VN")}đ
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <FileCode2 className="h-3.5 w-3.5 text-slate-600" />
              Tiến độ PLAN.md
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {doneTasks} <span className="text-xs font-normal text-slate-500">/ {totalTasks} tasks</span>
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("research")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "research"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-700 hover:bg-slate-200"
            }`}
          >
            <SearchCheck className="h-4 w-4" />
            1. Thu thập &amp; Loop 1 (E0–E5)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("verification")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "verification"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Scale className="h-4 w-4" />
            2. Giả thuyết (Loop 3) &amp; Đối thủ
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("funnel")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "funnel"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-700 hover:bg-slate-200"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            3. Phễu E5 &amp; Quyết định (Phase 4–5)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("specs")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === "specs"
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-700 hover:bg-slate-200"
            }`}
          >
            <FileCode2 className="h-4 w-4" />
            4. Quản lý 4 Spec &amp; Plan
          </button>
        </div>

        {/* Tab Views */}
        {activeTab === "research" && (
          <AdminResearchTab
            evidences={evidences}
            hasGemini={overview?.integrations.hasGemini ?? false}
            hasTavily={overview?.integrations.hasTavily ?? false}
            onRefresh={loadAllData}
          />
        )}
        {activeTab === "verification" && (
          <AdminVerificationTab
            hypotheses={hypotheses}
            competitors={competitors}
            onRefresh={loadAllData}
          />
        )}
        {activeTab === "funnel" && (
          <AdminFunnelDecisionTab
            leads={leads}
            segments={segments}
            overview={overview}
            onRefresh={loadAllData}
          />
        )}
        {activeTab === "specs" && (
          <AdminSpecsTab specs={specs} tasks={tasks} onRefresh={loadAllData} />
        )}
      </main>
    </div>
  );
}
