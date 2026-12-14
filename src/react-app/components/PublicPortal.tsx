import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileCheck2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { apiFetch } from "../api";
import type { Offer } from "../types";

interface PublicPortalProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

const OFFER_ICONS: Record<string, React.ReactNode> = {
  A: <Compass className="h-6 w-6 text-emerald-600" />,
  B: <TrendingUp className="h-6 w-6 text-indigo-600" />,
  C: <ShieldCheck className="h-6 w-6 text-amber-600" />,
};

export function PublicPortal({ currentPath, onNavigate }: PublicPortalProps) {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlug, setSelectedSlug] = useState<string>("goi-b");
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    contact_channel: "",
    segment_guess: "B",
    capital_tier: "200 triệu – 1 tỷ đồng",
    preferred_format: "1 buổi 1:1 (2h)",
    last_difficulty: "",
    how_handled: "",
    loss_time_or_money: "",
    past_paid_solution: "",
    why_unsatisfied: "",
    hiring_trigger: "",
  });

  useEffect(() => {
    apiFetch<{ ok: boolean; offers: Offer[] }>("/api/offers")
      .then((res) => {
        setOffers(res.offers);
      })
      .catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : "Không tải được danh sách dịch vụ.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const clean = currentPath.replace(/^\//, "");
    if (clean === "goi-a" || clean === "goi-b" || clean === "goi-c") {
      setSelectedSlug(clean);
      fetch(`/api/offers/${clean}/view`, { method: "POST" }).catch(() => {});
    }
  }, [currentPath]);

  const activeOffer = offers.find((o) => o.slug === selectedSlug) ?? offers[0];

  const handleSelectOffer = (slug: string) => {
    setSelectedSlug(slug);
    onNavigate(`/${slug}`);
    const el = document.getElementById("diagnostic-form");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams(window.location.search);
      const utm_source = params.get("utm_source") || params.get("ref") || "direct";
      const res = await apiFetch<{ ok: boolean; id: string }>("/api/leads", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          offer_slug: selectedSlug,
          utm_source,
        }),
      });
      setSubmittedId(res.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gửi thông tin thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white font-bold">
              S
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 leading-tight">
                Stock Demand Intelligence
              </p>
              <p className="text-xs text-slate-500">
                Tư vấn Cấu trúc Tài sản &amp; Quản trị Rủi ro 1:1
              </p>
            </div>
          </button>

          <div className="flex items-center gap-3">
            <nav className="hidden md:flex items-center gap-1.5 text-sm">
              {offers.map((o) => (
                <button
                  key={o.slug}
                  type="button"
                  onClick={() => handleSelectOffer(o.slug)}
                  className={`rounded-lg px-3 py-1.5 font-medium transition ${
                    selectedSlug === o.slug
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Gói {o.code}
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={() => onNavigate("/admin")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
            >
              <Lock className="h-3.5 w-3.5" />
              Workbench Nghiên cứu
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <FileCheck2 className="h-3.5 w-3.5" />
              Thử nghiệm Dịch vụ Tư vấn Độc lập 1:1 (Không phím hàng)
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              Đầu tư chứng khoán bài bản: Biết{" "}
              <span className="text-indigo-600">phân bổ tiền vào đâu</span>,{" "}
              <span className="text-emerald-600">khi nào đứng ngoài</span> và cách{" "}
              <span className="text-amber-600">bảo toàn thành quả</span>.
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg leading-relaxed">
              Thay vì chạy theo tin đồn hội nhóm hay mua bán theo cảm xúc, buổi làm việc
              chuyên sâu 1:1 (2 giờ) giúp bạn kiểm toán cấu trúc danh mục, chuẩn hóa quy trình
              ra quyết định và khóa chặt giới hạn rủi ro trước khi thị trường biến động.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#offers"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition"
              >
                Xem 3 giải pháp tư vấn
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#diagnostic-form"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition"
              >
                Điền bảng chẩn đoán nhu cầu
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Commercial Test Offers */}
      <section id="offers" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-900">
            3 Hướng tư vấn chuyên sâu đang thử nghiệm
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Chọn đúng vấn đề lớn nhất bạn đang gặp phải để xem chi tiết cấu trúc buổi làm việc.
          </p>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {offers.map((offer) => {
              const isSelected = offer.slug === selectedSlug;
              return (
                <div
                  key={offer.slug}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition ${
                    isSelected
                      ? "border-indigo-600 ring-2 ring-indigo-600/20 shadow-md"
                      : "border-slate-200 hover:border-slate-300 shadow-sm"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                        {OFFER_ICONS[offer.code]}
                        Đề xuất {offer.code}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {offer.duration_label}
                      </span>
                    </div>

                    <h3 className="mt-4 text-lg font-bold text-slate-900">{offer.name}</h3>
                    <p className="mt-1.5 text-sm font-medium text-indigo-700">{offer.tagline}</p>

                    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                      <strong className="text-slate-800">Phù hợp với:</strong>{" "}
                      {offer.target_segment}
                    </div>

                    <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                      {offer.value_proposition}
                    </p>

                    <ul className="mt-4 space-y-2">
                      {offer.deliverables.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-slate-500">Mức phí thử nghiệm:</span>
                      <span className="text-base font-bold text-slate-900">{offer.price_label}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectOffer(offer.slug)}
                      className={`mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                        isSelected
                          ? "bg-indigo-600 text-white hover:bg-indigo-700"
                          : "bg-slate-900 text-white hover:bg-slate-800"
                      }`}
                    >
                      {isSelected ? `Đang chọn Gói ${offer.code}` : `Chọn Gói ${offer.code} để chẩn đoán`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Diagnostic Intake Form (AGENTS.md past-behavior interview) */}
      <section id="diagnostic-form" className="border-t border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8">
            <div className="mb-6">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Bước 1 — Chẩn đoán thực tế trước khi đặt lịch
              </span>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                Bảng câu hỏi rà soát vấn đề đầu tư
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                {activeOffer
                  ? `Bạn đang chọn: ${activeOffer.name} (${activeOffer.price_label}). `
                  : ""}
                Thông tin trung thực về khó khăn đã gặp giúp buổi làm việc đi thẳng vào gốc rễ
                thay vì nói lý thuyết chung chung.
              </p>
            </div>

            {submittedId ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                  <div>
                    <h3 className="text-lg font-bold">Đã ghi nhận hồ sơ chẩn đoán của bạn!</h3>
                    <p className="mt-1 text-sm text-emerald-800">
                      Mã hồ sơ: <code className="font-mono font-semibold">{submittedId}</code>
                    </p>
                    <p className="mt-2 text-sm text-emerald-900 leading-relaxed">
                      Chúng tôi sẽ xem kỹ bài toán thực tế bạn vừa chia sẻ và phản hồi qua kênh{" "}
                      <strong>{form.contact_channel}</strong> trong vòng 24 giờ để trao đổi nhu
                      cầu trước khi xác nhận lịch buổi 1:1.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedId(null);
                        setForm({
                          ...form,
                          last_difficulty: "",
                          how_handled: "",
                          loss_time_or_money: "",
                          past_paid_solution: "",
                          why_unsatisfied: "",
                          hiring_trigger: "",
                        });
                      }}
                      className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Gửi thêm một hồ sơ khác
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {errorMsg && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    {errorMsg}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Họ tên / Tên gọi *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="VD: Nguyễn Minh"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Zalo / Email / SĐT liên hệ *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.contact_channel}
                      onChange={(e) => setForm({ ...form, contact_channel: e.target.value })}
                      placeholder="VD: Zalo 090x... hoặc email"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Gói dịch vụ quan tâm
                    </label>
                    <select
                      value={selectedSlug}
                      onChange={(e) => setSelectedSlug(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="goi-a">Gói A — Phân bổ tài sản</option>
                      <option value="goi-b">Gói B — Hệ thống ra quyết định</option>
                      <option value="goi-c">Gói C — Quản trị vốn &amp; rủi ro</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Quy mô vốn đầu tư hiện tại
                    </label>
                    <select
                      value={form.capital_tier}
                      onChange={(e) => setForm({ ...form, capital_tier: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    >
                      <option>Dưới 200 triệu</option>
                      <option>200 triệu – 1 tỷ đồng</option>
                      <option>1 tỷ – 5 tỷ đồng</option>
                      <option>Trên 5 tỷ đồng</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Hình thức bạn ưu tiên
                    </label>
                    <select
                      value={form.preferred_format}
                      onChange={(e) => setForm({ ...form, preferred_format: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                    >
                      <option>1 buổi 1:1 (2h)</option>
                      <option>Đồng hành dài hạn (theo quý/năm)</option>
                      <option>Chưa rõ — cần trao đổi thêm</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nhóm mô tả sát nhất với bạn hiện tại
                  </label>
                  <select
                    value={form.segment_guess}
                    onChange={(e) => setForm({ ...form, segment_guess: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="A">A. Có tiền nhàn rỗi nhưng chưa biết phân bổ tài sản</option>
                    <option value="B">B. Đang đầu tư nhưng thường xuyên mất phương hướng</option>
                    <option value="C">C. Tài khoản quy mô lớn, muốn quản trị rủi ro chặt</option>
                    <option value="D">D. Từng có lợi nhuận nhưng không biết cách bảo toàn thành quả</option>
                    <option value="E">E. Bận rộn công việc chính, không có thời gian theo dõi bảng điện</option>
                    <option value="F">F. Hay bị ảnh hưởng bởi FOMO, tin tức và các hội nhóm</option>
                  </select>
                </div>

                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                    6 Câu hỏi hành vi thực tế
                  </p>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      1. Lần gần nhất bạn gặp khó khăn hoặc sai lầm khi đầu tư là khi nào? Chuyện gì đã xảy ra? *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={form.last_difficulty}
                      onChange={(e) => setForm({ ...form, last_difficulty: e.target.value })}
                      placeholder="VD: Đợt chỉnh tháng vừa rồi mình mua đuổi theo room rồi bị kẹp..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      2. Lúc đó bạn đã xử lý vấn đề đó như thế nào? *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.how_handled}
                      onChange={(e) => setForm({ ...form, how_handled: e.target.value })}
                      placeholder="VD: Gồng lỗ chờ hồi, hỏi thêm môi giới hoặc cắt lỗ toàn bộ..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      3. Bạn đã mất khoảng bao nhiêu thời gian hoặc tiền bạc vì vấn đề đó? *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.loss_time_or_money}
                      onChange={(e) => setForm({ ...form, loss_time_or_money: e.target.value })}
                      placeholder="VD: Mất khoảng 15% NAV / hoặc mất 2 tiếng mỗi tối xem tin..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      4. Bạn đã từng trả tiền cho giải pháp nào trước đây chưa? (Khóa học, room VIP, phần mềm...) *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.past_paid_solution}
                      onChange={(e) => setForm({ ...form, past_paid_solution: e.target.value })}
                      placeholder="VD: Từng đóng 5 triệu học phân tích kỹ thuật / Chưa từng trả tiền..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      5. Vì sao giải pháp đó (hoặc việc tự nghiên cứu) chưa đáp ứng được nhu cầu của bạn? *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.why_unsatisfied}
                      onChange={(e) => setForm({ ...form, why_unsatisfied: e.target.value })}
                      placeholder="VD: Lý thuyết chung chung, không áp dụng đúng quy mô vốn và lịch làm việc của tôi..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      6. Điều gì quan trọng nhất khiến bạn quyết định thuê một người tư vấn độc lập? *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.hiring_trigger}
                      onChange={(e) => setForm({ ...form, hiring_trigger: e.target.value })}
                      placeholder="VD: Không xung đột lợi ích phí giao dịch, có quy trình rõ ràng, bảo mật danh mục..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition"
                >
                  {submitting
                    ? "Đang gửi hồ sơ chẩn đoán..."
                    : "Gửi hồ sơ chẩn đoán & Đăng ký trao đổi 1:1"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Compliance Footer (SPEC.md section 7) */}
      <footer className="border-t border-slate-200 bg-slate-900 py-8 text-slate-400">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl text-xs leading-relaxed">
              <p className="flex items-center gap-1.5 font-semibold text-slate-200">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                Giới hạn phạm vi dịch vụ &amp; Miễn trừ trách nhiệm
              </p>
              <p className="mt-1.5">
                Hệ thống này phục vụ nghiên cứu nhu cầu và thiết kế phương pháp tư vấn cấu trúc
                tài sản, quy trình ra quyết định và quản trị rủi ro. Chúng tôi{" "}
                <strong className="text-slate-200">
                  không đưa ra khuyến nghị mua/bán mã cổ phiếu cá nhân
                </strong>
                , không nhận quản lý tài sản ủy thác và không thực hiện giao dịch thay khách hàng.
              </p>
            </div>
            <div className="text-xs text-slate-500">
              <p>Chạy trên Cloudflare Workers + D1</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
