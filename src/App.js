import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  Trash2,
  Edit3,
  Upload,
  ShoppingCart,
  LogOut,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";

// ✅ تم الربط بنجاح بمشروعك السحابي يا فارس
const SUPABASE_URL = "https://tfmijnzijhrdzvsvcksx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_OVVoCl7lK3qiM17OuPkAtA_rwJdwUEO";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export default function App() {
  const [user, setUser] = useState(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [authError, setAuthError] = useState("");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [salesFilter, setSalesFilter] = useState("monthly");
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      fetchItems();
    } else {
      setItems([]);
    }
  }, [user]);

  async function fetchItems() {
    setLoading(true);
    const { data, error } = await supabase
      .from("antique_items")
      .select("*")
      .order("code", { ascending: false });
    if (!error && data) setItems(data);
    setLoading(false);
  }

  function showSuccess(msg) {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3000);
  }

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError("");
    if (!authEmail || !authPassword) return;

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({
        email: authEmail,
        password: authPassword,
      });
      if (error) setAuthError(error.message);
      else showSuccess("تم إنشاء الحساب بنجاح! يمكنك الدخول الآن.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: authPassword,
      });
      if (error) setAuthError(error.message);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  function nextCode() {
    const activeItems = items.filter((i) => !i.is_sold);
    const nums = activeItems
      .map((i) => parseInt((i.code || "").replace(/\D/g, ""), 10))
      .filter((n) => !isNaN(n));
    const max = nums.length ? Math.max(...nums) : 0;
    return `E${String(max + 1).padStart(4, "0")}`;
  }

  function openNew() {
    setEditing({
      code: nextCode(),
      name: "",
      price_display: "",
      price_final_customer: "",
      price_dealer: "",
      price_sold_actual: "",
      specs: "",
      reason: "",
      photo: "",
      is_sold: false,
    });
    setShowForm(true);
  }

  function handlePhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        // تحديد أقصى عرض مسموح بيه عشان نحافظ على السرعة والمساحة
        const maxWidth = 1000;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        // حفظ الصورة بجودة 80% (0.8) وبأبعاد مظبوطة عشان مساحة سوبابيس والجودة تضل عالية
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.8);
        setEditing((prev) => ({
          ...prev,
          photo: compressedDataUrl,
        }));
      };
      img.src = uploadEvent.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function saveItem() {
    if (!editing.name.trim() || !editing.code.trim()) return;
    const toSave = {
      code: editing.code.trim().toUpperCase(),
      name: editing.name.trim(),
      price_display: editing.price_display,
      price_final_customer: editing.price_final_customer,
      price_dealer: editing.price_dealer,
      price_sold_actual: editing.price_sold_actual,
      specs: editing.specs,
      reason: editing.reason,
      photo: editing.photo,
      is_sold: editing.is_sold,
      user_id: user.id,
    };

    if (editing.id) {
      const { error } = await supabase
        .from("antique_items")
        .update(toSave)
        .eq("id", editing.id);
      if (!error) showSuccess("تم تحديث القطعة سحابياً! 🔄");
    } else {
      const { error } = await supabase.from("antique_items").insert([toSave]);
      if (!error) showSuccess("تم حفظ القطعة الجديدة في حسابك! 💾✨");
    }

    setShowForm(false);
    setEditing(null);
    fetchItems();
  }

  async function markAsSold(item, defaultPrice) {
    const actualPrice = window.prompt(
      `أدخل سعر البيع الفعلي بالجنيه للقطعة:`,
      defaultPrice || ""
    );
    if (actualPrice === null) return;

    const { error } = await supabase
      .from("antique_items")
      .update({
        is_sold: true,
        price_sold_actual: actualPrice,
        sold_date: new Date().toISOString(),
      })
      .eq("id", item.id);

    if (!error) {
      showSuccess("مبروك البيع! تم التوثيق في حسابك. 🎉");
      fetchItems();
    }
  }

  async function deleteItem(id) {
    if (window.confirm("هل تريد الحذف نهائياً؟")) {
      const { error } = await supabase
        .from("antique_items")
        .delete()
        .eq("id", id);
      if (!error) {
        showSuccess("تم الحذف بنجاح.");
        fetchItems();
      }
    }
  }

  const activeItems = items.filter((i) => !i.is_sold);
  const filteredActive = activeItems.filter(
    (i) =>
      (i.code || "").toLowerCase().includes(query.trim().toLowerCase()) ||
      i.name.toLowerCase().includes(query.trim().toLowerCase())
  );
  const soldItems = items.filter((i) => i.is_sold);

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const filteredSalesTotal = soldItems.reduce((acc, curr) => {
    if (!curr.sold_date) return acc;
    const itemDate = new Date(curr.sold_date);
    if (
      salesFilter === "monthly" &&
      itemDate.getMonth() === currentMonth &&
      itemDate.getFullYear() === currentYear
    ) {
      return acc + (parseFloat(curr.price_sold_actual) || 0);
    }
    if (salesFilter === "yearly" && itemDate.getFullYear() === currentYear) {
      return acc + (parseFloat(curr.price_sold_actual) || 0);
    }
    if (salesFilter === "total") {
      return acc + (parseFloat(curr.price_sold_actual) || 0);
    }
    return acc;
  }, 0);

  if (!user) {
    return (
      <div
        dir="rtl"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, #110708 0%, #290d10 50%, #110708 100%)",
          fontFamily: "sans-serif",
          padding: "20px",
        }}
      >
        <div
          style={{
            background: "#ffffff",
            borderRadius: "24px",
            boxShadow: "0 25px 50px -12px rgba(139, 0, 0, 0.3)",
            width: "100%",
            maxWidth: "420px",
            padding: "40px 30px",
            border: "1px solid rgba(212, 175, 55, 0.4)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* شريط أحمر وذهبي فخم فوق */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "6px",
              background: "linear-gradient(90deg, #8B0000, #b38f43, #d4af37)",
            }}
          ></div>

          {/* الهيدر */}
          <div
            style={{
              textAlign: "center",
              marginBottom: "30px",
              marginTop: "10px",
            }}
          >
            <div
              style={{
                width: "60px",
                height: "60px",
                margin: "0 auto 15px",
                borderRadius: "16px",
                background: "#fdf8ee",
                border: "1px solid #e6d5b8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
              }}
            >
              🏺
            </div>
            <h1
              style={{
                fontSize: "22px",
                fontWeight: "900",
                color: "#1a1a1a",
                margin: "0 0 5px 0",
              }}
            >
              Alm Eldeen Antique
            </h1>
            <p
              style={{
                fontSize: "11px",
                fontWeight: "700",
                color: "#b38f43",
                margin: 0,
                letterSpacing: "1px",
              }}
            >
              ANTIQUE INVENTORY
            </p>
          </div>

          {/* رسالة الخطأ */}
          {authError && (
            <div
              style={{
                marginBottom: "20px",
                padding: "12px",
                background: "#fef2f2",
                borderRight: "4px solid #8B0000",
                color: "#8B0000",
                fontSize: "12px",
                borderRadius: "8px",
                fontWeight: "600",
              }}
            >
              ⚠️ {authError}
            </div>
          )}

          {/* الفورم */}
          <form
            onSubmit={handleAuth}
            style={{ display: "flex", flexDirection: "column", gap: "16px" }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: "bold",
                  color: "#374151",
                  marginBottom: "6px",
                }}
              >
                البريد الإلكتروني
              </label>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="name@shop.com"
                style={{
                  width: "100%",
                  border: "2px solid #e5e7eb",
                  borderRadius: "12px",
                  padding: "12px",
                  fontSize: "14px",
                  outline: "none",
                  backgroundColor: "#f9fafb",
                  boxSizing: "border-box",
                }}
                required
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: "bold",
                  color: "#374151",
                  marginBottom: "6px",
                }}
              >
                كلمة المرور
              </label>
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                style={{
                  width: "100%",
                  border: "2px solid #e5e7eb",
                  borderRadius: "12px",
                  padding: "12px",
                  fontSize: "14px",
                  outline: "none",
                  backgroundColor: "#f9fafb",
                  boxSizing: "border-box",
                }}
                required
              />
            </div>

            <button
              type="submit"
              style={{
                width: "100%",
                background: "linear-gradient(135deg, #8B0000 0%, #A52A2A 100%)",
                color: "#ffffff",
                fontWeight: "bold",
                padding: "14px",
                borderRadius: "12px",
                fontSize: "14px",
                border: "none",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(139, 0, 0, 0.3)",
                marginTop: "10px",
                transition: "all 0.2s",
              }}
            >
              {isSignUp
                ? "إنشاء حساب جديد (Sign Up) ✨"
                : "تسجيل الدخول (Log In) 🔐"}
            </button>
          </form>

          {/* زر تبديل الحالة */}
          <div
            style={{
              textAlign: "center",
              marginTop: "24px",
              paddingTop: "16px",
              borderTop: "1px solid #f3f4f6",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setAuthError("");
              }}
              style={{
                background: "none",
                border: "none",
                color: "#b38f43",
                fontWeight: "bold",
                fontSize: "12px",
                cursor: "pointer",
              }}
            >
              {isSignUp
                ? "هل لديك حساب بالفعل؟ سجل دخول (Log In)"
                : "ليس لديك حساب؟ أنشئ حساب جديد (Sign Up)"}
            </button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div
      dir="rtl"
      style={{
        background:
          "linear-gradient(135deg, #110708 0%, #290d10 50%, #110708 100%)",
        minHeight: "100vh",
        color: "#ffffff",
        fontFamily: "sans-serif",
      }}
      className="w-full"
    >
      <link
        href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css"
        rel="stylesheet"
      />

      {/* Header */}
      <div
        style={{
          background: "linear-gradient(135deg, #1A100A, #2C1E15)",
          borderBottom: "3px solid #D4AF37",
        }}
        className="px-5 py-4 shadow-lg text-white"
      >
        <div className="flex flex-col sm:flex-row items-center justify-between max-w-4xl mx-auto gap-4">
          <div className="text-center sm:text-right">
            <h1
              style={{ fontSize: "2rem" }}
              className="text-[#D4AF37] font-bold"
            >
              Alm Eldeen Antique
            </h1>
            <p className="text-gray-300 text-xs mt-1 font-bold">
              كل ما هو أنتيك
            </p>
            <div className="text-[10px] text-yellow-400 bg-yellow-950/40 inline-block px-2 py-0.5 rounded mt-1"></div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="bg-[#D4AF37] text-[#1A100A] font-bold px-3 py-1.5 rounded-xl text-xs shadow">
              {activeItems.length} بالمعرض
            </div>

            <div className="relative bg-green-700 rounded-xl shadow flex items-center h-8 font-bold text-xs text-white">
              <span className="px-3 border-l border-green-600 whitespace-nowrap">
                {salesFilter === "monthly"
                  ? "الشهرية"
                  : salesFilter === "yearly"
                  ? "السنوية"
                  : "الكلية"}
                : {filteredSalesTotal} ج.م
              </span>
              <select
                value={salesFilter}
                onChange={(e) => setSalesFilter(e.target.value)}
                style={{ backgroundColor: "#15803D" }}
                className="outline-none px-2 h-full cursor-pointer font-bold appearance-none pl-5"
              >
                <option value="monthly">شهري</option>
                <option value="yearly">سنوي</option>
                <option value="total">كلي</option>
              </select>
            </div>

            <button
              onClick={handleLogout}
              className="bg-red-700 hover:bg-red-800 text-white p-1.5 rounded-xl shadow transition-colors"
              title="خروج"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {successMessage && (
          <div className="bg-green-100 text-green-800 text-center rounded-xl p-3 mb-4 text-sm font-bold shadow-sm">
            {successMessage}
          </div>
        )}

        {/* Search & Add */}
        <div className="flex gap-2 mb-6">
          <div className="flex-1 flex items-center gap-3 bg-white border-2 border-[#D4AF37] rounded-xl px-4 py-2 shadow-sm">
            <Search size={20} className="text-[#B38F43]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بكود أو اسم القطعة في معرضك الحالي..."
              className="bg-transparent outline-none w-full text-base font-bold text-[#2C1E15]"
            />
          </div>
          <button
            onClick={openNew}
            style={{ background: "#B38F43", color: "#FFFFFF" }}
            className="rounded-xl px-5 font-bold flex items-center gap-2 shadow"
          >
            <Plus size={18} />{" "}
            <span className="whitespace-nowrap">إضافة قطعة</span>
          </button>
        </div>

        {loading ? (
          <div className="text-center font-bold text-gray-500 py-10">
            جاري تحديث البيانات من السيرفر السحابي... ⏳
          </div>
        ) : (
          <>
            {/* المعرض الحالي */}
            <h2
              style={{ fontSize: "18px", borderRight: "4px solid #B38F43" }}
              className="font-bold mb-4 pr-2 text-[#2C1E15]"
            >
              القطع المعروضة حالياً بالمعرض ({filteredActive.length})
            </h2>
            {filteredActive.length === 0 ? (
              <div className="bg-white border-2 border-dashed border-[#D4AF37] rounded-2xl py-8 text-center text-gray-400 font-bold mb-10">
                المعرض فارغ حالياً.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 mb-10">
                {filteredActive.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex flex-col justify-between"
                  >
                    <div>
                      {item.photo && (
                        <div
                          className="w-full h-48 rounded-lg overflow-hidden mb-3 cursor-pointer flex items-center justify-center"
                          style={{ background: "transparent" }}
                          onClick={() => setPreviewPhoto(item.photo)}
                        >
                          <img
                            src={item.photo}
                            alt={item.name}
                            className="w-full h-full object-cover rounded-md"
                            style={{
                              imageRendering: "-webkit-optimize-contrast",
                            }}
                          />
                        </div>
                      )}
                      <div className="flex justify-between items-start mb-2">
                        <span
                          className="px-2.5 py-1 rounded-md font-bold text-xs"
                          style={{
                            background: "#1a1012",
                            color: "#d4af37",
                            border: "1px solid rgba(212, 175, 55, 0.4)",
                          }}
                        >
                          {item.code}
                        </span>
                        <div className="text-gray-500 text-xs">
                          سعر العرض:{" "}
                          <span className="text-gray-800 font-bold">
                            {item.price_display || "—"} ج.م
                          </span>
                        </div>
                      </div>
                      <h3 className="text-base font-bold text-[#2C1E15] mb-2">
                        {item.name}
                      </h3>

                      <div
                        style={{
                          backgroundColor: "#FDFBF7",
                          border: "1px solid #E6DFCE",
                        }}
                        className="p-2 rounded-lg mb-2 text-xs grid grid-cols-2 gap-1 font-bold"
                      >
                        <div className="text-red-700">
                          نهائي زبون: {item.price_final_customer || "—"} ج.م
                        </div>
                        <div className="text-blue-800">
                          نهائي تاجر: {item.price_dealer || "—"} ج.m
                        </div>
                      </div>

                      {item.specs && (
                        <p className="text-xs text-gray-600 bg-gray-50 p-1.5 rounded mb-1 border-r-2 border-[#D4AF37]">
                          <b>المواصفات:</b> {item.specs}
                        </p>
                      )}
                      {item.reason && (
                        <p className="text-xs text-gray-600 bg-gray-50 p-1.5 rounded border-r-2 border-[#B38F43]">
                          <b>السبب:</b> {item.reason}
                        </p>
                      )}
                    </div>
                    <div className="flex justify-between items-center mt-3 pt-2 border-t border-gray-100">
                      <button
                        onClick={() =>
                          markAsSold(item, item.price_final_customer)
                        }
                        style={{ backgroundColor: "#15803D" }}
                        className="text-white px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 shadow"
                      >
                        <ShoppingCart size={12} /> تم البيع $
                      </button>
                      <div className="flex gap-3 text-gray-400">
                        <button
                          onClick={() => {
                            setEditing({ ...item });
                            setShowForm(true);
                          }}
                          className="hover:text-blue-600"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          onClick={() => deleteItem(item.id)}
                          className="hover:text-red-600"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* سجل المبيعات */}
            <h2
              style={{ fontSize: "18px", borderRight: "4px solid #15803D" }}
              className="font-bold mb-4 pr-2 text-green-800 mt-6"
            >
              سجل القطع المباعة وتوثيق الأسعار ({soldItems.length})
            </h2>
            {soldItems.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-2xl py-6 text-center text-gray-400 font-bold">
                لا مبيعات بعد.
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <table className="w-full text-right text-xs">
                  <thead
                    style={{ backgroundColor: "#1A100A", color: "#D4AF37" }}
                    className="font-bold"
                  >
                    <tr>
                      <th className="p-3 text-center">الصورة</th>
                      <th className="p-3">الكود</th>
                      <th className="p-3">الاسم</th>
                      <th className="p-3">تاريخ البيع</th>
                      <th className="p-3 text-green-500 font-black">
                        سعر البيع الفعلي
                      </th>
                      <th className="p-3 text-center">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-bold">
                    {soldItems.map((item) => (
                      <tr key={item.id} className="hover:bg-green-50/50">
                        <td className="p-2 text-center flex justify-center">
                          {item.photo ? (
                            <div
                              className="w-10 h-10 rounded border border-gray-200 overflow-hidden cursor-pointer"
                              onClick={() => setPreviewPhoto(item.photo)}
                            >
                              <img
                                src={item.photo}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <span className="text-gray-400 text-[10px]">
                              بدون صورة
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono text-gray-600">
                          {item.code}
                        </td>
                        <td className="p-3 text-[#2C1E15]">{item.name}</td>
                        <td className="p-3 text-gray-400 text-[10px]">
                          {item.sold_date
                            ? new Date(item.sold_date).toLocaleDateString(
                                "ar-EG"
                              )
                            : "—"}
                        </td>
                        <td className="p-3 text-green-700 bg-green-50 font-black text-sm">
                          {item.price_sold_actual} ج.م
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => deleteItem(item.id)}
                            className="text-red-600 hover:underline"
                          >
                            حذف
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* نافذة تكبير الصورة */}
      {previewPhoto && (
        <div
          style={{
            backgroundColor: "rgba(0,0,0,0.8)",
            position: "fixed",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 10000,
            padding: "20px",
          }}
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            style={{
              position: "relative",
              maxWidth: "90%",
              maxHeight: "90%",
              margin: "auto",
            }}
          >
            <img
              src={previewPhoto}
              alt="Preview"
              style={{
                display: "block",
                maxWidth: "100vw",
                maxHeight: "95vh",
                objectFit: "contain",
              }}
            />
          </div>
        </div>
      )}

      {/* Form Modal */}
      {showForm && editing && (
        <div
          style={{
            backgroundColor: "rgba(0,0,0,0.6)",
            position: "fixed",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            display: "flex",
            alignItems: "start",
            justifyContent: "center",
            padding: "10px",
            zIndex: 9999,
            overflowY: "auto",
          }}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "450px",
              padding: "20px",
              borderTop: "5px solid #D4AF37",
              marginTop: "10px",
              marginBottom: "20px",
            }}
          >
            <h2
              style={{ fontSize: "16px", fontWeight: "bold" }}
              className="mb-3 border-b pb-2 text-[#2C1E15]"
            >
              تفاصيل أسعار ومواصفات القطعة
            </h2>

            <div style={{ marginBottom: "12px" }}>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handlePhoto}
                style={{ display: "none" }}
              />
              {editing.photo ? (
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: "120px",
                    borderRadius: "12px",
                    overflow: "hidden",
                    border: "2px solid #D4AF37",
                  }}
                >
                  <img
                    src={editing.photo}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                  <button
                    onClick={() => setEditing({ ...editing, photo: "" })}
                    style={{
                      position: "absolute",
                      top: "6px",
                      right: "6px",
                      backgroundColor: "#DC2626",
                      color: "#FFFFFF",
                      border: "none",
                      padding: "3px 6px",
                      borderRadius: "20px",
                      fontSize: "10px",
                      cursor: "pointer",
                    }}
                  >
                    حذف
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    width: "100%",
                    height: "65px",
                    border: "2px dashed #CBD5E1",
                    borderRadius: "12px",
                    backgroundColor: "#F8FAFC",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#64748B",
                    cursor: "pointer",
                  }}
                >
                  <Upload size={16} style={{ color: "#B38F43" }} />
                  <span style={{ fontSize: "11px", fontWeight: "bold" }}>
                    اضغط لرفع أو تصوير صورة للقطعة
                  </span>
                </button>
              )}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginBottom: "15px",
              }}
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-gray-500">
                    كود القطعة
                  </label>
                  <input
                    type="text"
                    placeholder="الكود"
                    value={editing.code || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, code: e.target.value })
                    }
                    style={{
                      width: "100%",
                      border: "2px solid #E2E8F0",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      backgroundColor: "#ffffff",
                      color: "#000000",
                      fontWeight: "bold",
                    }}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-500">
                    اسم قطعة الأنتيك
                  </label>
                  <input
                    type="text"
                    placeholder=""
                    value={editing.name || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, name: e.target.value })
                    }
                    style={{
                      width: "100%",
                      border: "2px solid #E2E8F0",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      backgroundColor: "#ffffff",
                      color: "#000000",
                      fontWeight: "bold",
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  background: "#FDFBF7",
                  padding: "8px",
                  borderRadius: "10px",
                  border: "1px solid #E6DFCE",
                }}
                className="flex flex-col gap-1.5"
              >
                <div>
                  <label className="text-[11px] font-bold text-gray-700">
                    1. سعر العرض (للزباين)
                  </label>
                  <input
                    type="text"
                    value={editing.price_display || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, price_display: e.target.value })
                    }
                    style={{
                      width: "100%",
                      border: "2px solid #D4AF37",
                      padding: "5px 10px",
                      borderRadius: "8px",
                      backgroundColor: "#ffffff",
                      color: "#000000",
                      fontWeight: "bold",
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-red-700">
                      2. نهائي زبون
                    </label>
                    <input
                      type="text"
                      value={editing.price_final_customer || ""}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          price_final_customer: e.target.value,
                        })
                      }
                      style={{
                        width: "100%",
                        border: "2px solid #FCA5A5",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        backgroundColor: "#ffffff",
                        color: "#000000",
                        fontWeight: "bold",
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-blue-700">
                      3. نهائي تاجر
                    </label>
                    <input
                      type="text"
                      value={editing.price_dealer || ""}
                      onChange={(e) =>
                        setEditing({ ...editing, price_dealer: e.target.value })
                      }
                      style={{
                        width: "100%",
                        border: "2px solid #93C5FD",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        backgroundColor: "#ffffff",
                        color: "#000000",
                        fontWeight: "bold",
                      }}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-500">
                  المواصفات (الخامة، العصر)
                </label>
                <textarea
                  value={editing.specs || ""}
                  onChange={(e) =>
                    setEditing({ ...editing, specs: e.target.value })
                  }
                  style={{
                    width: "100%",
                    border: "2px solid #E2E8F0",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    backgroundColor: "#ffffff",
                    color: "#000000",
                    fontWeight: "bold",
                    height: "35px",
                    resize: "none",
                  }}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-500">
                  سبب تسعيرها
                </label>
                <textarea
                  value={editing.reason || ""}
                  onChange={(e) =>
                    setEditing({ ...editing, reason: e.target.value })
                  }
                  style={{
                    width: "100%",
                    border: "2px solid #E2E8F0",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    backgroundColor: "#ffffff",
                    color: "#000000",
                    fontWeight: "bold",
                    height: "35px",
                    resize: "none",
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                borderTop: "1px solid #EEE",
                paddingTop: "12px",
              }}
            >
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
                style={{
                  flex: 1,
                  backgroundColor: "#EF4444",
                  color: "#FFFFFF",
                  fontWeight: "bold",
                  padding: "8px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  border: "none",
                }}
              >
                إلغاء
              </button>
              <button
                onClick={(e) => {
                  if (e.currentTarget.disabled) return;
                  e.currentTarget.disabled = true;
                  e.currentTarget.style.backgroundColor = "#cccccc";
                  saveItem();
                }}
                style={{
                  flex: 2,
                  backgroundColor: "#B38F43",
                  color: "#FFFFFF",
                  fontWeight: "bold",
                  padding: "8px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                حفظ وتأكيد القطعة 📸✨
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
