import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../shared/DashboardLayout";
import FloatingCalculator from "../shared/FloatingCalculator";
import ModeratorEarnings from "./ModeratorEarnings";
import SupplyDashboard from "../shared/SupplyDashboard";
import SupplyStockDashboard from "../shared/SupplyStockDashboard";
import ModeratorProductStockDashboard from "../shared/ModeratorProductStockDashboard";
import {
  logoutAuthSession,
  authFetch,
} from "../../utils/authSession";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// -------------------- Styles --------------------

const cardStyle = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 14,
  padding: 18,
  minWidth: 0,
  boxSizing: "border-box",
};

const buttonStyle = {
  border: "1px solid #d1d5db",
  background: "#fff",
  borderRadius: 8,
  padding: "9px 12px",
  cursor: "pointer",
  fontWeight: 600,
  fontSize: 13,
};

const primaryButton = {
  ...buttonStyle,
  background: "#2563eb",
  color: "#fff",
  borderColor: "#2563eb",
};

const successButton = {
  ...buttonStyle,
  background: "#059669",
  color: "#fff",
  borderColor: "#059669",
};

const dangerButton = {
  ...buttonStyle,
  background: "#dc2626",
  color: "#fff",
  borderColor: "#dc2626",
};

const inputStyle = {
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  padding: 10,
  border: "1px solid #d1d5db",
  borderRadius: 8,
  background: "#fff",
  fontSize: 14,
};

// -------------------- Helpers --------------------

function idOf(item) {
  return item?._id || item?.id;
}

function getList(data, key) {
  if (Array.isArray(data)) return data;

  const result = data?.[key] || data?.items || data?.data || [];

  return Array.isArray(result) ? result : [];
}

function readModeratorListCache(key) {
  try {
    const value = window.localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : null;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function hasModeratorListCache(key) {
  try {
    const value = window.localStorage.getItem(key);
    return value !== null && Array.isArray(JSON.parse(value));
  } catch {
    return false;
  }
}

function saveModeratorListCache(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn("Could not save moderator list cache:", err);
  }
}

const MODERATOR_ATTENDANCE_CACHE_KEY = "prebotix-moderator-attendance-v1";
const MODERATOR_ACTIVE_TAB_KEY = "prebotix-moderator-active-tab-v1";
const MODERATOR_VALID_TABS = [
  "dashboard",
  "orders",
  "courier",
  "supply",
  "supplyStock",
  "productStock",
  "history",
  "messages",
  "sales",
  "attendance",
  "earnings",
  "profile",
];

function readModeratorActiveTab() {
  try {
    const savedTab = window.localStorage.getItem(MODERATOR_ACTIVE_TAB_KEY);
    return MODERATOR_VALID_TABS.includes(savedTab) ? savedTab : "dashboard";
  } catch {
    return "dashboard";
  }
}

function saveModeratorActiveTab(tab) {
  try {
    if (MODERATOR_VALID_TABS.includes(tab)) {
      window.localStorage.setItem(MODERATOR_ACTIVE_TAB_KEY, tab);
    }
  } catch (err) {
    console.warn("Could not save moderator active tab:", err);
  }
}

function readModeratorAttendanceCache() {
  try {
    const raw = window.localStorage.getItem(MODERATOR_ATTENDANCE_CACHE_KEY);
    const value = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function saveModeratorAttendanceCache(value) {
  try {
    window.localStorage.setItem(
      MODERATOR_ATTENDANCE_CACHE_KEY,
      JSON.stringify({ ...value, cachedAt: Date.now() })
    );
  } catch (err) {
    console.warn("Could not save moderator attendance cache:", err);
  }
}

function statusOf(order) {
  return String(order?.status || "pending").toLowerCase();
}

function money(value) {
  return `৳${Number(value || 0).toLocaleString("en-BD")}`;
}

function getCustomerName(order) {
  return (
    order?.shippingAddress?.fullName ||
    order?.customer?.name ||
    order?.user?.name ||
    order?.customerName ||
    order?.name ||
    "Customer"
  );
}

function isMessageInDateRange(
  dateValue,
  range,
  startDate,
  endDate
) {
  if (range === "all") return true;
  if (!dateValue) return false;

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return false;

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  if (range === "today") {
    const tomorrow = new Date(todayStart);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return date >= todayStart && date < tomorrow;
  }

  if (range === "7days" || range === "30days") {
    const from = new Date(todayStart);

    from.setDate(
      from.getDate() - (range === "7days" ? 6 : 29)
    );

    return date >= from && date <= now;
  }

  if (range === "custom") {
    if (startDate) {
      const from = new Date(`${startDate}T00:00:00`);

      if (date < from) return false;
    }

    if (endDate) {
      const to = new Date(`${endDate}T23:59:59.999`);

      if (date > to) return false;
    }

    return true;
  }

  return true;
}

// -------------------- Component --------------------

export default function ModeratorDashboard({
  websiteName = "PreBotix",
  lang = "en",
  setLang,
  mobileOpen = false,
  setMobileOpen,
}) {
  const navigate = useNavigate();

  const [tab, setTab] = useState(readModeratorActiveTab);
  const [allowedTabs, setAllowedTabs] = useState({
    dashboard: true,
    orders: true,
    courier: true,
    supply: true,
    supplyStock: true,
    productStock: true,
    history: true,
    messages: true,
    sales: true,
    attendance: true,
    earnings: true,
    profile: true,
  });

  const activeTab = allowedTabs[tab]
    ? tab
    : MODERATOR_VALID_TABS.find((item) => allowedTabs[item]) || tab;

  // Keep visited tab components mounted to preserve their data and UI state.
  const [visitedTabs, setVisitedTabs] = useState(() => [readModeratorActiveTab()]);

  useEffect(() => {
    setVisitedTabs((current) =>
      current.includes(activeTab) ? current : [...current, activeTab]
    );
  }, [activeTab]);

  // Persist the tab that is currently available to this moderator.
  useEffect(() => {
    saveModeratorActiveTab(activeTab);
  }, [activeTab]);

  const [orders, setOrders] = useState(() => readModeratorListCache("prebotix-moderator-orders-v1"));
  const [orderBarcodeValues, setOrderBarcodeValues] = useState({});
  const [scanningBarcodeOrderId, setScanningBarcodeOrderId] = useState("");
  const [orderHistory, setOrderHistory] = useState(() => readModeratorListCache("prebotix-moderator-history-v1"));
  const [messages, setMessages] = useState(() => readModeratorListCache("prebotix-moderator-messages-v1"));
  const [todayAttendance, setTodayAttendance] = useState(() => readModeratorAttendanceCache()?.todayAttendance ?? null);
  const [attendanceSettings, setAttendanceSettings] = useState(() => readModeratorAttendanceCache()?.attendanceSettings ?? null);
  const [transitionAvailableAt, setTransitionAvailableAt] = useState(() => readModeratorAttendanceCache()?.transitionAvailableAt ?? null);
  const [transitionClock, setTransitionClock] = useState(0);
  const attendanceLoadedRef = useRef(!!readModeratorAttendanceCache());
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceActionLoading, setAttendanceActionLoading] = useState("");

  const transitionRemainingMs = transitionAvailableAt && transitionClock > 0
    ? Math.max(0, new Date(transitionAvailableAt).getTime() - transitionClock)
    : 0;

  useEffect(() => {
    if (!transitionAvailableAt) return undefined;

    const initialTimer = window.setTimeout(
      () => setTransitionClock(Date.now()),
      0
    );
    const timer = window.setInterval(() => {
      setTransitionClock(Date.now());
    }, 1000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [transitionAvailableAt]);

  const [replyDrafts, setReplyDrafts] = useState({});

  const [historySearch, setHistorySearch] = useState("");
  const [historyDateFilter, setHistoryDateFilter] = useState("all");

  const [orderFilter, setOrderFilter] = useState("all");

  const [messageDateFilter, setMessageDateFilter] = useState("all");
  const [messageStartDate, setMessageStartDate] = useState("");
  const [messageEndDate, setMessageEndDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const ordersLoadedRef = useRef(
    hasModeratorListCache("prebotix-moderator-orders-v1")
  );
  const historyLoadedRef = useRef(
    hasModeratorListCache("prebotix-moderator-history-v1")
  );
  const messagesLoadedRef = useRef(
    hasModeratorListCache("prebotix-moderator-messages-v1")
  );

  const [ordersLoaded, setOrdersLoaded] = useState(() =>
    hasModeratorListCache("prebotix-moderator-orders-v1")
  );
  const [historyLoaded, setHistoryLoaded] = useState(() =>
    hasModeratorListCache("prebotix-moderator-history-v1")
  );
  const [messagesLoaded, setMessagesLoaded] = useState(() =>
    hasModeratorListCache("prebotix-moderator-messages-v1")
  );

  useEffect(() => {
    if (ordersLoadedRef.current) {
      saveModeratorListCache("prebotix-moderator-orders-v1", orders);
    }
  }, [orders]);

  useEffect(() => {
    if (historyLoadedRef.current) {
      saveModeratorListCache("prebotix-moderator-history-v1", orderHistory);
    }
  }, [orderHistory]);

  useEffect(() => {
    if (messagesLoadedRef.current) {
      saveModeratorListCache("prebotix-moderator-messages-v1", messages);
    }
  }, [messages]);

  const [historyActionId, setHistoryActionId] = useState("");
  const [deletingMessageId, setDeletingMessageId] = useState("");
  const [deletingAllMessages, setDeletingAllMessages] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [profile, setProfile] = useState(null);
  const profileLoadedRef = useRef(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const profilePictureInputRef = useRef(null);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");

  const t = useCallback((en, bn) => (lang === "bn" ? bn : en), [lang]);

  // -------------------- Logout --------------------

  const handleLogout = () => {
    try {
      window.localStorage.removeItem(MODERATOR_ACTIVE_TAB_KEY);
    } catch (err) {
      console.warn("Could not clear moderator active tab:", err);
    }
    void logoutAuthSession();
    navigate("/", { replace: true });
    window.location.reload();
  };

  // -------------------- API Request --------------------

  const request = useCallback(async (path, options = {}) => {
    const response = await authFetch(
      `${API}/api/moderator${path}`,
      {
        ...options,
        headers: {
          ...options.headers,
          ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        },
      }
    );

    const raw = await response.text();

    let data;

    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      data = { message: raw };
    }

    if (!response.ok) {
      throw new Error(
        data?.message ||
          data?.error ||
          `Request failed (${response.status})`
      );
    }

    return data;
  }, []);

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      const data = await request("/profile");
      setProfile(data?.profile || null);
      profileLoadedRef.current = true;
    } catch (err) {
      setProfileError(err.message || t("Could not load profile.", "প্রোফাইল লোড করা যায়নি।"));
    } finally {
      setProfileLoading(false);
    }
  }, [request, t]);

  async function saveProfile(event) {
    event.preventDefault();
    if (!profile || profileSaving) return;
    setProfileSaving(true);
    setProfileError("");
    setProfileNotice("");
    try {
      const data = await request("/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name: profile.name,
          phone: profile.phone,
          address: profile.address,
        }),
      });
      setProfile(data?.profile || profile);
      setProfileNotice(data?.message || t("Profile updated successfully.", "প্রোফাইল আপডেট হয়েছে।"));
    } catch (err) {
      setProfileError(err.message || t("Could not save profile.", "প্রোফাইল সংরক্ষণ করা যায়নি।"));
    } finally {
      setProfileSaving(false);
    }
  }

  async function uploadProfilePicture(file) {
    if (!file || profileSaving) return;
    setProfileSaving(true);
    setProfileError("");
    setProfileNotice("");
    try {
      const formData = new FormData();
      formData.append("profilePicture", file);
      const data = await request("/profile/picture", { method: "POST", body: formData });
      setProfile(data?.profile || profile);
      setProfileNotice(data?.message || t("Profile picture updated.", "প্রোফাইল ছবি আপডেট হয়েছে।"));
    } catch (err) {
      setProfileError(err.message || t("Could not upload profile picture.", "প্রোফাইল ছবি আপলোড করা যায়নি।"));
    } finally {
      setProfileSaving(false);
    }
  }

  useEffect(() => {
    if (activeTab === "profile" && !profileLoadedRef.current) {
      void loadProfile();
    }
  }, [activeTab, loadProfile]);

  // Admin-controlled tab visibility is loaded from the backend.
  // Backend middleware independently enforces the same permissions.
  useEffect(() => {
    let alive = true;
    request("/permissions")
      .then((data) => {
        if (!alive) return;
        const next = data?.tabs && typeof data.tabs === "object" ? data.tabs : {};
        setAllowedTabs((current) => ({ ...current, ...next }));
      })
      .catch((err) => {
        if (alive) console.error("Could not load moderator permissions:", err.message);
      });
    return () => { alive = false; };
  }, [request]);

  // -------------------- Load Orders --------------------

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent && !ordersLoadedRef.current) setLoading(true);
    if (!silent) setError("");

    try {
      const data = await request("/orders");
      const nextOrders = getList(data, "orders");
      setOrders(nextOrders);
      ordersLoadedRef.current = true;
      setOrdersLoaded(true);
      saveModeratorListCache("prebotix-moderator-orders-v1", nextOrders);
    } catch (err) {
      if (!silent) setError(
        err.message ||
          t("Could not load orders.", "অর্ডার লোড করা যায়নি।")
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [request, t]);


  // -------------------- Load History --------------------

  const loadOrderHistory = useCallback(async ({ silent = false } = {}) => {
    if (!silent && !historyLoadedRef.current) setHistoryLoading(true);
    if (!silent) setError("");

    try {
      const data = await request("/order-history");

      const nextHistory = getList(data, "history");
      setOrderHistory(nextHistory);
      historyLoadedRef.current = true;
      setHistoryLoaded(true);
      saveModeratorListCache("prebotix-moderator-history-v1", nextHistory);
    } catch (err) {
      if (!silent) setError(
        err.message ||
          t(
            "Could not load Order History.",
            "অর্ডার হিস্টোরি লোড করা যায়নি।"
          )
      );
    } finally {
      if (!silent) setHistoryLoading(false);
    }
  }, [request, t]);

  // -------------------- Delete History Entry --------------------

  async function deleteHistoryEntry(historyId) {
    if (!historyId || historyActionId) return;


    setHistoryActionId(String(historyId));
    setError("");
    setNotice("");

    try {
      await request(`/order-history/${historyId}`, {
        method: "DELETE",
      });

      setOrderHistory((previous) =>
        previous.filter(
          (item) => String(item._id) !== String(historyId)
        )
      );

      setNotice(
        t(
          "History entry deleted. Original order remains unchanged.",
          "হিস্টোরি এন্ট্রি মুছে ফেলা হয়েছে। মূল অর্ডার অপরিবর্তিত আছে।"
        )
      );
    } catch (err) {
      setError(
        err.message ||
          t(
            "Could not delete History entry.",
            "হিস্টোরি এন্ট্রি মুছতে সমস্যা হয়েছে।"
          )
      );
    } finally {
      setHistoryActionId("");
    }
  }

  // -------------------- Physical Order Barcode Verification --------------------

  async function scanOrderUnitBarcode(event, order) {
    event?.preventDefault();
    const orderId = idOf(order);
    const unitId = String(orderBarcodeValues[orderId] || "").trim();
    if (!orderId || !unitId || scanningBarcodeOrderId) return;

    setScanningBarcodeOrderId(orderId);
    setError("");
    setNotice("");
    try {
      const data = await request("/orders/barcode/scan", {
        method: "POST",
        body: JSON.stringify({ orderId, unitId }),
      });
      setOrderBarcodeValues((current) => ({ ...current, [orderId]: "" }));
      setNotice(data.message || t("Physical unit verified.", "Physical Unit যাচাই হয়েছে।"));
      await loadOrders({ silent: true });
    } catch (err) {
      setError(err.message || t("Could not verify this physical unit.", "Physical Unit যাচাই করা যায়নি।"));
    } finally {
      setScanningBarcodeOrderId("");
    }
  }

  // -------------------- Update Order Status --------------------

  async function updateStatus(order, status) {
    const orderId = idOf(order);

    if (!orderId) {
      setError(
        t("Order ID is missing.", "অর্ডার আইডি পাওয়া যায়নি।")
      );
      return;
    }

    const allowedStatuses = [
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      setError(
        t("Invalid order status.", "অর্ডারের স্ট্যাটাস সঠিক নয়।")
      );
      return;
    }

    if (saving) return;

    let reason = "";

    if (status === "cancelled") {
      const confirmed = window.confirm(
        t(
          "Are you sure you want to cancel this order?",
          "আপনি কি নিশ্চিত যে এই অর্ডারটি বাতিল করতে চান?"
        )
      );

      if (!confirmed) return;

      reason =
        window.prompt(
          t(
            "Enter the cancellation reason:",
            "অর্ডার বাতিলের কারণ লিখুন:"
          )
        ) || "";

      if (!reason.trim()) {
        setError(
          t(
            "Cancellation reason is required.",
            "অর্ডার বাতিলের কারণ লিখতে হবে।"
          )
        );
        return;
      }
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (status === "cancelled") {
        await request(`/orders/${orderId}/cancel`, {
          method: "PATCH",
          body: JSON.stringify({
            reason: reason.trim(),
          }),
        });
      } else {
        await request(`/orders/${orderId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });
      }

      const messages = {
        confirmed: [
          "Order confirmed successfully.",
          "অর্ডার নিশ্চিত হয়েছে।",
        ],
        processing: [
          "Order marked as processing.",
          "অর্ডার প্রসেসিং হিসেবে চিহ্নিত হয়েছে।",
        ],
        shipped: [
          "Order marked as shipped.",
          "অর্ডার পাঠানো হয়েছে।",
        ],
        delivered: [
          "Order marked as delivered.",
          "অর্ডার ডেলিভারি সম্পন্ন হয়েছে।",
        ],
        cancelled: [
          "Order cancelled successfully.",
          "অর্ডার বাতিল হয়েছে।",
        ],
      };

      setNotice(t(...messages[status]));

      await loadOrders();
    } catch (err) {
      setError(
        err.message ||
          t("Could not update order.", "অর্ডার আপডেট করা যায়নি।")
      );
    } finally {
      setSaving(false);
    }
  }

  // -------------------- Customer Messages --------------------

  const loadMessages = useCallback(async ({ silent = false } = {}) => {
    if (!silent && !messagesLoadedRef.current) setLoading(true);
    if (!silent) setError("");

    try {
      const data = await request("/messages");
      const nextMessages = getList(data, "messages");
      setMessages(nextMessages);
      messagesLoadedRef.current = true;
      setMessagesLoaded(true);
      saveModeratorListCache("prebotix-moderator-messages-v1", nextMessages);
    } catch (err) {
      if (!silent) setError(
        err.message ||
          t("Could not load messages.", "মেসেজ লোড করা যায়নি।")
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [request, t]);

  async function sendReply(message) {
    const messageId = idOf(message);
    const reply = String(replyDrafts[messageId] || "").trim();

    if (!messageId || !reply) {
      setError(
        t(
          "Please enter a reply first.",
          "আগে একটি উত্তর লিখুন।"
        )
      );
      return;
    }

    if (saving) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await request(`/messages/${messageId}`, {
        method: "PATCH",
        body: JSON.stringify({
          reply,
          status: "replied",
        }),
      });

      setReplyDrafts((previous) => ({
        ...previous,
        [messageId]: "",
      }));

      setNotice(
        t(
          "Reply sent successfully.",
          "উত্তর সফলভাবে পাঠানো হয়েছে।"
        )
      );

      await loadMessages();
    } catch (err) {
      setError(
        err.message ||
          t("Could not send reply.", "উত্তর পাঠানো যায়নি।")
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteFullMessage(message) {
    const messageId = idOf(message);

    if (
      !messageId ||
      deletingMessageId ||
      deletingAllMessages
    ) {
      return;
    }

    const confirmed = window.confirm(
      t(
        "Delete this customer message?",
        "এই গ্রাহকের মেসেজটি মুছবেন?"
      )
    );

    if (!confirmed) return;

    setDeletingMessageId(String(messageId));
    setError("");
    setNotice("");

    try {
      await request(`/messages/${messageId}`, {
        method: "DELETE",
      });

      setMessages((previous) =>
        previous.filter(
          (item) => String(idOf(item)) !== String(messageId)
        )
      );

      setReplyDrafts((previous) => {
        const next = { ...previous };
        delete next[messageId];
        return next;
      });

      setNotice(
        t(
          "Message deleted successfully.",
          "মেসেজ মুছে ফেলা হয়েছে।"
        )
      );
    } catch (err) {
      setError(
        err.message ||
          t("Could not delete message.", "মেসেজ মুছতে সমস্যা হয়েছে।")
      );
    } finally {
      setDeletingMessageId("");
    }
  }

  async function deleteFilteredMessages(filteredMessages) {
    if (
      deletingAllMessages ||
      deletingMessageId ||
      loading
    ) {
      return;
    }

    const ids = filteredMessages.map(idOf).filter(Boolean);

    if (!ids.length) return;



    setDeletingAllMessages(true);
    setError("");
    setNotice("");

    try {
      for (let i = 0; i < ids.length; i += 200) {
        await request("/messages/bulk", {
          method: "DELETE",
          body: JSON.stringify({
            ids: ids.slice(i, i + 200),
          }),
        });
      }

      const deletedSet = new Set(ids.map(String));

      setMessages((previous) =>
        previous.filter(
          (item) => !deletedSet.has(String(idOf(item)))
        )
      );

      setReplyDrafts((previous) => {
        const next = { ...previous };
        ids.forEach((id) => delete next[id]);
        return next;
      });

      setNotice(
        t(
          `${ids.length} messages deleted successfully.`,
          `${ids.length}টি মেসেজ মুছে ফেলা হয়েছে।`
        )
      );
    } catch (err) {
      setError(
        err.message ||
          t(
            "Could not delete all filtered messages.",
            "ফিল্টার করা সব মেসেজ মুছতে সমস্যা হয়েছে।"
          )
      );

      await loadMessages();
    } finally {
      setDeletingAllMessages(false);
    }
  }

  // -------------------- Load Active Tab --------------------

  // -------------------- Attendance --------------------

  const loadAttendance = useCallback(async (silent = false) => {
    // Use the cached attendance immediately; show a loader only on the very first load.
    if (!silent && !attendanceLoadedRef.current) setAttendanceLoading(true);

    try {
      const [todayData, historyData] = await Promise.all([
        request("/attendance/today"),
        request("/attendance"),
      ]);

      setTodayAttendance(todayData?.attendance || null);
      setAttendanceSettings(todayData?.settings || null);
      setTransitionAvailableAt(todayData?.transitionAvailableAt || null);
      setTransitionClock(Date.now());
      const nextAttendanceHistory = Array.isArray(historyData?.attendance)
        ? historyData.attendance
        : [];
      saveModeratorAttendanceCache({
        todayAttendance: todayData?.attendance || null,
        attendanceHistory: nextAttendanceHistory,
        attendanceSettings: todayData?.settings || null,
        transitionAvailableAt: todayData?.transitionAvailableAt || null,
      });
      attendanceLoadedRef.current = true;
    } catch (err) {
      if (!silent) {
        setError(err.message || "Could not load attendance.");
      }
    } finally {
      setAttendanceLoading(false);
    }
  }, [request]);

  async function runAttendanceAction(action, path) {
    setAttendanceActionLoading(action);
    setError("");
    setNotice("");

    try {
      const data = await request(path, { method: "POST" });
      setNotice(data?.message || "Attendance updated successfully.");
      await loadAttendance(true);
    } catch (err) {
      setError(err.message || "Attendance action failed.");
    } finally {
      setAttendanceActionLoading("");
    }
  }


  const attendanceDuration = (value) => {
    const total = Math.max(0, Number(value || 0));
    const hours = Math.floor(total / 60);
    const minutes = total % 60;

    return `${hours}h ${minutes}m`;
  };


  const getWeeklyOffDaysText = (days) => {
    if (!Array.isArray(days)) {
      if (typeof days === "string") {
        days = days.split(",").map((day) => day.trim()).filter(Boolean);
      } else {
        return "—";
      }
    }

    const dayNames = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    const dayNamesBn = [
      "রবিবার",
      "সোমবার",
      "মঙ্গলবার",
      "বুধবার",
      "বৃহস্পতিবার",
      "শুক্রবার",
      "শনিবার",
    ];

    if (!days.length) return "—";

    return days
      .map((day) => {
        // Admin saves weekday indexes: 0 = Sunday, 6 = Saturday
        if (Number.isInteger(day) && day >= 0 && day <= 6) {
          return lang === "bn" ? dayNamesBn[day] : dayNames[day];
        }

        // Also support weekday names if returned as strings
        const index = dayNames.findIndex(
          (name) => name.toLowerCase() === String(day).trim().toLowerCase()
        );

        if (index !== -1) {
          return lang === "bn" ? dayNamesBn[index] : dayNames[index];
        }

        return String(day);
      })
      .join(", ");
  };


  useEffect(() => {
    let refreshing = false;

    const loadActiveTab = async (silent = false) => {
      if (refreshing) return;

      refreshing = true;

      try {
        if (
          activeTab === "dashboard" ||
          activeTab === "orders" ||
          activeTab === "courier"
        ) {
          await loadOrders({ silent });
        } else if (activeTab === "history") {
          await loadOrderHistory({ silent });
        } else if (activeTab === "messages") {
          await loadMessages({ silent });
        } else if (activeTab === "attendance") {
          await loadAttendance(silent);
        }
      } finally {
        refreshing = false;
      }
    };

    loadActiveTab(false);

    const timer =
      activeTab === "earnings"
        ? null
        : window.setInterval(() => loadActiveTab(true), 15000);

    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [
    activeTab,
    loadOrders,
    loadOrderHistory,
    loadMessages,
    loadAttendance,
  ]);
  // -------------------- Navigation --------------------

  const navItems = [
    {
      id: "dashboard",
      label: t("Dashboard", "ড্যাশবোর্ড"),
      labelBn: "ড্যাশবোর্ড",
      icon: "▦",
    },
    {
      id: "orders",
      label: t("Assigned Orders", "বরাদ্দ অর্ডার"),
      labelBn: "বরাদ্দ অর্ডার",
      icon: "▤",
    },
    {
      id: "courier",
      label: t("Courier Orders", "কুরিয়ার অর্ডার"),
      labelBn: "কুরিয়ার অর্ডার",
      icon: "📦",
    },
    {
      id: "supplyStock",
      label: t("Supply Stock", "সাপ্লাই স্টক"),
      labelBn: "সাপ্লাই স্টক",
      icon: "📦",
    },
    {
      id: "productStock",
      label: t("Product Stock", "প্রোডাক্ট স্টক"),
      labelBn: "প্রোডাক্ট স্টক",
      icon: "📦",
    },
    {
      id: "history",
      label: t("Order History", "অর্ডার হিস্টোরি"),
      labelBn: "অর্ডার হিস্টোরি",
      icon: "🗂️",
    },
    {
      id: "messages",
      label: t("Customer Messages", "গ্রাহকের বার্তা"),
      labelBn: "গ্রাহকের বার্তা",
      icon: "✉",
    },
    {
      id: "sales",
      label: t("My Sales", "আমার বিক্রয়"),
      labelBn: "আমার বিক্রয়",
      icon: "↗",
    },
    {
      id: "attendance",
      label: t("Attendance", "উপস্থিতি"),
      labelBn: "উপস্থিতি",
      icon: "◷",
    },
    {
      id: "earnings",
      label: t("Earnings", "আয়"),
      labelBn: "আয়",
      icon: "৳",
    },
    {
      id: "profile",
      label: t("Profile", "প্রোফাইল"),
      labelBn: "প্রোফাইল",
      icon: "♙",
    },
  ].filter((item) => allowedTabs[item.id]);

  const title =
    navItems.find((item) => item.id === activeTab)?.label ||
    t("Moderator Dashboard", "মডারেটর ড্যাশবোর্ড");

  // -------------------- Dashboard Data --------------------

  const pendingCount = orders.filter(
    (order) => statusOf(order) === "pending"
  ).length;

  const confirmedCount = orders.filter((order) =>
    ["confirmed", "processing", "shipped", "delivered"].includes(
      statusOf(order)
    )
  ).length;

  const cancelledCount = orders.filter(
    (order) => statusOf(order) === "cancelled"
  ).length;

  const visibleOrders =
    orderFilter === "all"
      ? orders
      : orders.filter(
          (order) => statusOf(order) === orderFilter
        );

  const courierOrders = orders.filter((order) => {
    const items = Array.isArray(order?.items) ? order.items : [];
    const hasSupplyItems = items.some((item) => item?.source === "supply");

    return (
      !hasSupplyItems &&
      String(order?.courier?.provider || "").toLowerCase() === "pathao" &&
      Boolean(String(order?.courier?.consignmentId || "").trim())
    );
  });

  const visibleOrderHistory = orderHistory.filter((item) => {
    const query = historySearch.trim().toLowerCase();

    const matchesSearch =
      !query ||
      [
        item.orderNumber,
        item.customerName,
        item.customerEmail,
        item.customerPhone,
        item.shippingAddress?.fullName,
        item.shippingAddress?.phone,
        item.shippingAddress?.email,
        item.paymentReference,
        item.paymentTransactionId,
      ].some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

    if (!matchesSearch) return false;

    if (historyDateFilter === "all") return true;

    const date = new Date(
      item.completedAt || item.createdAt
    );

    if (Number.isNaN(date.getTime())) return false;

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    if (historyDateFilter === "today") {
      return date >= todayStart && date <= now;
    }

    const days = historyDateFilter === "7days" ? 7 : 30;
    const from = new Date(todayStart);

    from.setDate(from.getDate() - (days - 1));

    return date >= from && date <= now;
  });

  const filteredMessages = messages.filter((message) =>
    isMessageInDateRange(
      message.createdAt,
      messageDateFilter,
      messageStartDate,
      messageEndDate
    )
  );

  // -------------------- Render --------------------

  return (
    <DashboardLayout
      role="moderator"
      websiteName={websiteName}
      title={title}
      subtitle={t(
        "Manage your assigned work",
        "আপনার বরাদ্দ কাজ পরিচালনা করুন"
      )}
      activeTab={activeTab}
      onTabChange={(nextTab) => {
        setTab(nextTab);
        setError("");
        setNotice("");
      }}
      navItems={navItems}
      lang={lang}
      setLang={setLang}
      mobileOpen={mobileOpen}
      setMobileOpen={setMobileOpen}
      onLogout={handleLogout}
    >
      <div style={{ display: "grid", gap: 20 }}>
        {error && (
          <div
            role="alert"
            style={{
              background: "#fef2f2",
              color: "#b91c1c",
              border: "1px solid #fecaca",
              padding: 13,
              borderRadius: 9,
              overflowWrap: "anywhere",
            }}
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            style={{
              background: "#ecfdf5",
              color: "#047857",
              border: "1px solid #a7f3d0",
              padding: 13,
              borderRadius: 9,
              overflowWrap: "anywhere",
            }}
          >
            {notice}
          </div>
        )}

        {/* ==================== Dashboard ==================== */}

        {activeTab === "dashboard" && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(150px, 1fr))",
                gap: 14,
              }}
            >
              {[
                [
                  t("Assigned Orders", "বরাদ্দ অর্ডার"),
                  orders.length,
                ],
                [
                  t("Pending", "অপেক্ষমাণ"),
                  pendingCount,
                ],
                [
                  t("In Progress", "চলমান"),
                  confirmedCount,
                ],
                [
                  t("Cancelled", "বাতিল"),
                  cancelledCount,
                ],
              ].map(([label, value]) => (
                <div key={label} style={cardStyle}>
                  <div style={{ color: "#6b7280", fontSize: 13 }}>
                    {label}
                  </div>
                  <div
                    style={{
                      fontSize: 28,
                      fontWeight: 800,
                      marginTop: 8,
                    }}
                  >
                    {value}
                  </div>
                </div>
              ))}
            </div>

            <section style={cardStyle}>
              <h2 style={{ fontSize: 18, marginTop: 0 }}>
                {t(
                  "Recent Assigned Orders",
                  "সাম্প্রতিক বরাদ্দ অর্ডার"
                )}
              </h2>

              <p style={{ color: "#6b7280", fontSize: 13 }}>
                {t(
                  "Manage orders and courier progress from the sections below.",
                  "নিচের বিভাগগুলো থেকে অর্ডার ও কুরিয়ারের অগ্রগতি পরিচালনা করুন।"
                )}
              </p>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  style={primaryButton}
                  onClick={() => setTab("orders")}
                >
                  {t("View Orders", "অর্ডার দেখুন")}
                </button>

                <button
                  type="button"
                  style={buttonStyle}
                  onClick={() => setTab("courier")}
                >
                  {t("Courier Orders", "কুরিয়ার অর্ডার")}
                </button>

                <button
                  type="button"
                  style={buttonStyle}
                  onClick={() => setTab("history")}
                >
                  {t("Order History", "অর্ডার হিস্টোরি")}
                </button>
              </div>
            </section>
          </>
        )}

        {/* ==================== Assigned Orders ==================== */}

        {activeTab === "orders" && (
          <section style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
                marginBottom: 16,
              }}
            >
              <h2 style={{ fontSize: 18, margin: 0 }}>
                {t("Assigned Orders", "বরাদ্দ অর্ডার")}
              </h2>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <select
                  aria-label="Filter orders"
                  value={orderFilter}
                  onChange={(event) =>
                    setOrderFilter(event.target.value)
                  }
                  style={{
                    ...buttonStyle,
                    maxWidth: "100%",
                  }}
                >
                  <option value="all">{t("All statuses", "সব স্ট্যাটাস")}</option>
                  <option value="pending">{t("Pending", "অপেক্ষমাণ")}</option>
                  <option value="confirmed">{t("Confirmed", "নিশ্চিত")}</option>
                  <option value="processing">{t("Processing", "প্রসেসিং")}</option>
                  <option value="shipped">{t("Shipped", "পাঠানো হয়েছে")}</option>
                  <option value="delivered">{t("Delivered", "ডেলিভারি সম্পন্ন")}</option>
                  <option value="cancelled">{t("Cancelled", "বাতিল")}</option>
                </select>

                <button
                  type="button"
                  style={buttonStyle}
                  onClick={loadOrders}
                  disabled={loading}
                >
                  {loading
                    ? t("Loading...", "লোড হচ্ছে...")
                    : t("Refresh", "রিফ্রেশ")}
                </button>
              </div>
            </div>

            {loading && !ordersLoaded ? (
              <p>{t("Loading orders...", "অর্ডার লোড হচ্ছে...")}</p>
            ) : visibleOrders.length === 0 ? (
              <p style={{ color: "#6b7280" }}>
                {t("No orders found.", "কোনো অর্ডার পাওয়া যায়নি।")}
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    minWidth: 620,
                    borderCollapse: "collapse",
                  }}
                >
                  <thead>
                    <tr style={{ textAlign: "left", background: "#f9fafb" }}>
                      {[
                        t("Order", "অর্ডার"),
                        t("Customer", "ক্রেতা"),
                        t("Total", "মোট"),
                        t("Status", "স্ট্যাটাস"),
                        t("Actions", "অ্যাকশন"),
                      ].map((heading) => (
                        <th
                          key={heading}
                          style={{
                            padding: 12,
                            borderBottom: "1px solid #e5e7eb",
                            fontSize: 12,
                          }}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {visibleOrders.map((order, index) => {
                      const status = statusOf(order);
                      const orderId = idOf(order);

                      return (
                        <tr key={orderId || index}>
                          <td
                            style={{
                              padding: 12,
                              borderBottom: "1px solid #eee",
                            }}
                          >
                            {order.orderNumber ||
                              `#${String(orderId || "").slice(-8)}`}
                          </td>

                          <td
                            style={{
                              padding: 12,
                              borderBottom: "1px solid #eee",
                            }}
                          >
                            {getCustomerName(order)}
                          </td>

                          <td
                            style={{
                              padding: 12,
                              borderBottom: "1px solid #eee",
                            }}
                          >
                            {money(order.total)}
                          </td>

                          <td
                            style={{
                              padding: 12,
                              borderBottom: "1px solid #eee",
                            }}
                          >
                            {status}
                          </td>

                          <td
                            style={{
                              padding: 12,
                              borderBottom: "1px solid #eee",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: 7,
                                flexWrap: "wrap",
                              }}
                            >
                              {status === "confirmed" && order?.barcodeVerification?.required === true && (
                                <form
                                  onSubmit={(event) => scanOrderUnitBarcode(event, order)}
                                  style={{ display: "flex", gap: 6, flexWrap: "wrap", width: "100%" }}
                                >
                                  <input
                                    value={orderBarcodeValues[orderId] || ""}
                                    onChange={(event) => setOrderBarcodeValues((current) => ({ ...current, [orderId]: event.target.value }))}
                                    placeholder={t("Scan physical Unit ID", "Physical Unit ID scan করুন")}
                                    autoComplete="off"
                                    aria-label={t("Scan physical unit barcode for this order", "এই Order-এর Physical Unit Barcode scan করুন")}
                                    style={{ ...inputStyle, flex: "1 1 180px", minWidth: 150 }}
                                  />
                                  <button
                                    type="submit"
                                    style={successButton}
                                    disabled={!String(orderBarcodeValues[orderId] || "").trim() || scanningBarcodeOrderId === orderId}
                                  >
                                    {scanningBarcodeOrderId === orderId ? t("Checking...", "যাচাই হচ্ছে...") : t("Verify Unit", "Unit Verify")}
                                  </button>
                                  <small style={{ width: "100%", color: "#6b7280", fontSize: 11 }}>
                                    {t(
                                      `Physically verified ${order.barcodeVerification.scannedUnitCount || 0} / ${order.barcodeVerification.requiredUnitCount || 0} units`,
                                      `Physical যাচাই ${order.barcodeVerification.scannedUnitCount || 0} / ${order.barcodeVerification.requiredUnitCount || 0} ইউনিট`
                                    )}
                                  </small>
                                </form>
                              )}

                              {status === "pending" && (
                                <button
                                  type="button"
                                  style={successButton}
                                  disabled={saving}
                                  onClick={() =>
                                    updateStatus(order, "confirmed")
                                  }
                                >
                                  {t("Confirm", "নিশ্চিত করুন")}
                                </button>
                              )}

                              {["pending", "confirmed"].includes(status) && (
                                <button
                                  type="button"
                                  style={dangerButton}
                                  disabled={saving}
                                  onClick={() =>
                                    updateStatus(order, "cancelled")
                                  }
                                >
                                  {t("Cancel", "বাতিল")}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ==================== Courier Orders ==================== */}

        {activeTab === "courier" && (
          <section style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div>
                <h2 style={{ fontSize: 18, margin: 0 }}>
                  {t("Pathao Tracking", "Pathao ট্র্যাকিং")}
                </h2>
                <p style={{ color: "#6b7280", fontSize: 13 }}>
                  {t(
                    "View Pathao bookings created by Admin. This section is read-only.",
                    "Admin-এর তৈরি Pathao booking দেখুন। এই বিভাগটি শুধু দেখার জন্য।"
                  )}
                </p>
              </div>

              <button
                type="button"
                style={buttonStyle}
                onClick={loadOrders}
                disabled={loading}
              >
                {loading
                  ? t("Loading...", "লোড হচ্ছে...")
                  : t("Refresh", "রিফ্রেশ")}
              </button>
            </div>

            {loading && !ordersLoaded ? (
              <p>{t("Loading orders...", "অর্ডার লোড হচ্ছে...")}</p>
            ) : courierOrders.length === 0 ? (
              <p style={{ color: "#6b7280" }}>
                {t(
                  "No Pathao bookings found. Orders appear here after Admin creates a booking.",
                  "কোনো Pathao booking পাওয়া যায়নি। Admin booking তৈরি করলে এখানে দেখা যাবে।"
                )}
              </p>
            ) : (
              <div style={{ display: "grid", gap: 16 }}>
                {courierOrders.map((order, index) => {
                  const address = order?.shippingAddress || {};
                  const courier = order?.courier || {};
                  const orderId = idOf(order);
                  const courierStatus =
                    courier.orderStatus ||
                    courier.orderStatusSlug ||
                    (courier.bookingStatus === "booked" ? "Booked" : "N/A");

                  return (
                    <article
                      key={orderId || index}
                      style={{
                        border: "1px solid #e5e7eb",
                        borderRadius: 12,
                        padding: 16,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <h3 style={{ margin: 0, fontSize: 16 }}>
                            {order?.orderNumber ||
                              `#${String(orderId || "").slice(-8)}`}
                          </h3>
                          <p style={{ margin: "6px 0", color: "#6b7280" }}>
                            {getCustomerName(order)}
                          </p>
                        </div>

                        <span
                          style={{
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            padding: "5px 10px",
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {String(courierStatus).toUpperCase()}
                        </span>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                          gap: 12,
                          marginTop: 14,
                        }}
                      >
                        <div>
                          <strong>{t("Phone", "ফোন")}</strong>
                          <p style={{ margin: "5px 0" }}>
                            {address.phone || "N/A"}
                          </p>
                        </div>

                        <div>
                          <strong>{t("Delivery Address", "ডেলিভারি ঠিকানা")}</strong>
                          <p
                            style={{
                              margin: "5px 0",
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {[address.addressLine, address.city]
                              .filter(Boolean)
                              .join(", ") || "N/A"}
                          </p>
                        </div>

                        <div>
                          <strong>Consignment ID</strong>
                          <p
                            style={{
                              margin: "5px 0",
                              overflowWrap: "anywhere",
                              fontWeight: 700,
                            }}
                          >
                            {courier.consignmentId}
                          </p>
                        </div>

                        <div>
                          <strong>{t("Pathao Charge", "Pathao চার্জ")}</strong>
                          <p style={{ margin: "5px 0", fontWeight: 700 }}>
                            {money(courier.deliveryFee)}
                          </p>
                        </div>
                      </div>

                      <div
                        style={{
                          background: "#f9fafb",
                          borderRadius: 10,
                          padding: 12,
                          marginTop: 14,
                        }}
                      >
                        <strong>{t("Order Items", "অর্ডারের পণ্য")}</strong>
                        {Array.isArray(order?.items) && order.items.length ? (
                          <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
                            {order.items.map((item, itemIndex) => (
                              <li key={item?._id || itemIndex} style={{ marginTop: 5 }}>
                                {item?.name ||
                                  item?.title ||
                                  item?.product?.name ||
                                  "Product"}
                                {" × "}
                                {Number(item?.quantity || 1)}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p style={{ color: "#6b7280" }}>
                            {t("No items listed.", "কোনো পণ্য নেই।")}
                          </p>
                        )}
                      </div>

                      {address.note && (
                        <p style={{ marginTop: 12, overflowWrap: "anywhere" }}>
                          <strong>{t("Customer Note", "ক্রেতার নোট")}:</strong>{" "}
                          {address.note}
                        </p>
                      )}

                      {courier.trackingUrl ? (
                        <a
                          href={courier.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: "inline-block",
                            marginTop: 14,
                            color: "#1d4ed8",
                            fontWeight: 700,
                          }}
                        >
                          {t("Track Parcel", "পার্সেল ট্র্যাক করুন")} ↗
                        </a>
                      ) : (
                        <p style={{ color: "#6b7280", fontSize: 12, marginTop: 14 }}>
                          {t(
                            "Tracking link is not available yet. Use the Consignment ID to check the parcel with Pathao.",
                            "Tracking link এখনো পাওয়া যায়নি। Consignment ID দিয়ে Pathao-তে পার্সেল চেক করুন।"
                          )}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== Order History ==================== */}

        {activeTab === "history" && (
          <section style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
                marginBottom: 16,
              }}
            >
              <div>
                <h2 style={{ fontSize: 18, margin: 0 }}>
                  {t("Order History", "অর্ডার হিস্টোরি")}
                </h2>

                <p style={{ color: "#6b7280", fontSize: 13 }}>
                  {t(
                    "Completed and paid orders.",
                    "সম্পন্ন এবং পেমেন্ট গ্রহণ করা অর্ডার।"
                  )}
                </p>
              </div>

              <button
                type="button"
                style={buttonStyle}
                disabled={historyLoading}
                onClick={loadOrderHistory}
              >
                {historyLoading
                  ? t("Loading...", "লোড হচ্ছে...")
                  : t("Refresh History", "হিস্টোরি রিফ্রেশ")}
              </button>
            </div>

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 16,
              }}
            >
              <input
                value={historySearch}
                onChange={(event) =>
                  setHistorySearch(event.target.value)
                }
                placeholder={t(
                  "Search order, customer, phone, email or transaction",
                  "অর্ডার, ক্রেতা, ফোন, ইমেইল বা ট্রানজ্যাকশন খুঁজুন"
                )}
                style={{
                  ...inputStyle,
                  flex: "1 1 240px",
                }}
              />

              <select
                value={historyDateFilter}
                onChange={(event) =>
                  setHistoryDateFilter(event.target.value)
                }
                style={{
                  ...inputStyle,
                  width: "auto",
                  maxWidth: "100%",
                }}
              >
                <option value="all">{t("All dates", "সব তারিখ")}</option>
                <option value="today">{t("Today", "আজ")}</option>
                <option value="7days">{t("Last 7 days", "গত ৭ দিন")}</option>
                <option value="30days">{t("Last 30 days", "গত ৩০ দিন")}</option>
              </select>
            </div>

            <p style={{ color: "#6b7280", fontSize: 13 }}>
              {visibleOrderHistory.length} / {orderHistory.length}{" "}
              {t("orders", "টি অর্ডার")}
            </p>

            {historyLoading && !historyLoaded ? (
              <p>{t("Loading History...", "হিস্টোরি লোড হচ্ছে...")}</p>
            ) : visibleOrderHistory.length === 0 ? (
              <p style={{ color: "#6b7280" }}>
                {t(
                  "No History entries found.",
                  "কোনো হিস্টোরি পাওয়া যায়নি।"
                )}
              </p>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {visibleOrderHistory.map((item, index) => {
                  const historyId = idOf(item);
                  const busy =
                    historyActionId === String(historyId);

                  return (
                    <article
                      key={historyId || index}
                      style={{
                        border: "1px solid #e5e7eb",
                        borderRadius: 12,
                        padding: 15,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                          <strong>
                            {item.orderNumber ||
                              `#${String(item.orderId || "").slice(-8)}`}
                          </strong>

                          <p style={{ margin: "7px 0" }}>
                            {item.customerName ||
                              item.shippingAddress?.fullName ||
                              "Customer"}
                          </p>

                          <p
                            style={{
                              margin: "5px 0",
                              color: "#6b7280",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {item.customerPhone ||
                              item.shippingAddress?.phone ||
                              item.customerEmail ||
                              item.shippingAddress?.email ||
                              "N/A"}
                          </p>
                        </div>

                        <div style={{ minWidth: 130 }}>
                          <div style={{ fontSize: 18, fontWeight: 800 }}>
                            {money(item.total)}
                          </div>

                          <p style={{ margin: "6px 0" }}>
                            {t("Payment:", "পেমেন্ট:")}{" "}
                            {item.paymentStatus || "N/A"}
                          </p>

                          <p style={{ margin: "5px 0" }}>
                            {t("Method:", "পদ্ধতি:")}{" "}
                            {item.paymentMethodLabel ||
                              item.paymentMethod ||
                              "N/A"}
                          </p>

                          <p style={{ margin: "5px 0" }}>
                            {t("Courier:", "কুরিয়ার:")}{" "}
                            {item.courier?.provider || "N/A"}
                          </p>

                          {item.courier?.consignmentId && (
                            <p
                              style={{
                                margin: "5px 0",
                                overflowWrap: "anywhere",
                              }}
                            >
                              {t("Tracking ID:", "ট্র্যাকিং আইডি:")}{" "}
                              {item.courier.consignmentId}
                            </p>
                          )}
                        </div>
                      </div>

                      <p
                        style={{
                          fontSize: 12,
                          color: "#6b7280",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {t("Completed:", "সম্পন্ন:")}{" "}
                        {item.completedAt
                          ? new Date(item.completedAt).toLocaleString(
                              lang === "bn" ? "bn-BD" : "en-US"
                            )
                          : "N/A"}
                      </p>

                      <button
                        type="button"
                        style={{
                          ...dangerButton,
                          opacity: busy ? 0.6 : 1,
                        }}
                        disabled={!historyId || Boolean(historyActionId)}
                        onClick={() =>
                          deleteHistoryEntry(historyId)
                        }
                      >
                        {busy
                          ? t("Deleting...", "মুছে ফেলা হচ্ছে...")
                          : t(
                              "Delete History Entry",
                              "হিস্টোরি এন্ট্রি মুছুন"
                            )}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== Customer Messages ==================== */}

        {visitedTabs.includes("supply") && (
          <div hidden={activeTab !== "supply"}>
            <SupplyDashboard request={request} lang={lang} />
          </div>
        )}

        {visitedTabs.includes("supplyStock") && (
          <div hidden={activeTab !== "supplyStock"}>
            <SupplyStockDashboard request={request} lang={lang} websiteName={websiteName} />
          </div>
        )}

        {visitedTabs.includes("productStock") && (
          <div hidden={activeTab !== "productStock"}>
            <ModeratorProductStockDashboard request={request} lang={lang} websiteName={websiteName} />
          </div>
        )}

        {activeTab === "messages" && (
          <section style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <h2 style={{ fontSize: 18, margin: 0 }}>
                {t("Customer Messages", "গ্রাহকের বার্তা")}
              </h2>

              <button
                type="button"
                style={buttonStyle}
                onClick={loadMessages}
                disabled={loading || deletingAllMessages}
              >
                {loading
                  ? t("Loading...", "লোড হচ্ছে...")
                  : t("Refresh", "রিফ্রেশ")}
              </button>
            </div>

            {/* Date filters */}

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
                marginTop: 18,
                padding: 14,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 12,
              }}
            >
              <label style={{ fontSize: 13, fontWeight: 700 }}>
                {t("Filter by date:", "তারিখ অনুযায়ী ফিল্টার:")}
              </label>

              <select
                value={messageDateFilter}
                onChange={(event) =>
                  setMessageDateFilter(event.target.value)
                }
                style={{
                  ...inputStyle,
                  width: "auto",
                  maxWidth: "100%",
                }}
              >
                <option value="all">{t("All dates", "সব তারিখ")}</option>
                <option value="today">{t("Today", "আজ")}</option>
                <option value="7days">{t("Last 7 days", "গত ৭ দিন")}</option>
                <option value="30days">{t("Last 30 days", "গত ৩০ দিন")}</option>
                <option value="custom">{t("Custom range", "নিজের তারিখ")}</option>
              </select>

              {messageDateFilter === "custom" && (
                <>
                  <label style={{ fontSize: 12, color: "#475569" }}>
                    {t("From", "শুরু")}
                  </label>

                  <input
                    type="date"
                    value={messageStartDate}
                    max={messageEndDate || undefined}
                    onChange={(event) =>
                      setMessageStartDate(event.target.value)
                    }
                    style={{
                      ...inputStyle,
                      width: "auto",
                    }}
                  />

                  <label style={{ fontSize: 12, color: "#475569" }}>
                    {t("To", "শেষ")}
                  </label>

                  <input
                    type="date"
                    value={messageEndDate}
                    min={messageStartDate || undefined}
                    onChange={(event) =>
                      setMessageEndDate(event.target.value)
                    }
                    style={{
                      ...inputStyle,
                      width: "auto",
                    }}
                  />

                  <button
                    type="button"
                    style={buttonStyle}
                    onClick={() => {
                      setMessageStartDate("");
                      setMessageEndDate("");
                    }}
                  >
                    {t("Clear dates", "তারিখ মুছুন")}
                  </button>
                </>
              )}

              <div
                style={{
                  marginLeft: "auto",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#334155",
                }}
              >
                {filteredMessages.length} / {messages.length}{" "}
                {t("messages", "টি বার্তা")}
              </div>

              <button
                type="button"
                style={{
                  ...dangerButton,
                  opacity:
                    filteredMessages.length === 0 ||
                    deletingAllMessages ||
                    loading
                      ? 0.55
                      : 1,
                }}
                disabled={
                  filteredMessages.length === 0 ||
                  deletingAllMessages ||
                  loading ||
                  Boolean(deletingMessageId)
                }
                onClick={() =>
                  deleteFilteredMessages(filteredMessages)
                }
              >
                {deletingAllMessages
                  ? t("Deleting...", "মুছে ফেলা হচ্ছে...")
                  : t(
                      "Delete All Filtered Messages",
                      "ফিল্টার করা সব বার্তা মুছুন"
                    )}
              </button>
            </div>

            {/* Message list */}

            <div style={{ display: "grid", gap: 14, marginTop: 18 }}>
              {loading && !messagesLoaded ? (
                <p>{t("Loading messages...", "বার্তা লোড হচ্ছে...")}</p>
              ) : filteredMessages.length === 0 ? (
                <p style={{ color: "#6b7280" }}>
                  {t(
                    "No messages found for this date filter.",
                    "এই তারিখের ফিল্টারে কোনো বার্তা পাওয়া যায়নি।"
                  )}
                </p>
              ) : (
                filteredMessages.map((message, index) => {
                  const messageId = idOf(message);

                  const customer =
                    message?.name ||
                    message?.customer?.name ||
                    message?.user?.name ||
                    "Customer";

                  const publicReplies = (
                    Array.isArray(message.replies)
                      ? message.replies
                      : []
                  ).filter(
                    (entry) =>
                      String(entry.visibility || "public").toLowerCase() !==
                      "private"
                  );

                  return (
                    <article
                      key={messageId || index}
                      style={{
                        border: "1px solid #e5e7eb",
                        borderRadius: 12,
                        padding: 15,
                        background: "#fff",
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          flexWrap: "wrap",
                          gap: 12,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 700 }}>
                            {customer}
                          </div>

                          {message.email && (
                            <div
                              style={{
                                fontSize: 13,
                                color: "#6b7280",
                                marginTop: 4,
                                overflowWrap: "anywhere",
                              }}
                            >
                              {message.email}
                            </div>
                          )}

                          {message.createdAt && (
                            <div
                              style={{
                                fontSize: 12,
                                color: "#64748b",
                                marginTop: 5,
                              }}
                            >
                              {t("Submitted:", "জমা দেওয়া হয়েছে:")}{" "}
                              {new Date(message.createdAt).toLocaleString(
                                lang === "bn" ? "bn-BD" : "en-US"
                              )}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          style={{
                            ...dangerButton,
                            opacity:
                              deletingMessageId === String(messageId)
                                ? 0.6
                                : 1,
                          }}
                          disabled={
                            !messageId ||
                            Boolean(deletingMessageId) ||
                            deletingAllMessages
                          }
                          onClick={() => deleteFullMessage(message)}
                        >
                          {deletingMessageId === String(messageId)
                            ? t("Deleting...", "মুছে ফেলা হচ্ছে...")
                            : t("Delete Message", "বার্তা মুছুন")}
                        </button>
                      </div>

                      <p
                        style={{
                          whiteSpace: "pre-wrap",
                          lineHeight: 1.6,
                          overflowWrap: "anywhere",
                        }}
                      >
                        {message.message ||
                          message.content ||
                          message.text ||
                          ""}
                      </p>

                      {/* Public replies */}

                      <div
                        style={{
                          display: "grid",
                          gap: 10,
                          marginTop: 12,
                        }}
                      >
                        {publicReplies.map((entry, replyIndex) => (
                          <div
                            key={
                              entry._id ||
                              `${entry.senderRole}-${replyIndex}`
                            }
                            style={{
                              background:
                                entry.senderRole === "moderator"
                                  ? "#eff6ff"
                                  : "#f0fdf4",
                              border: "1px solid #dbe5ee",
                              borderRadius: 10,
                              padding: 12,
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                gap: 8,
                                flexWrap: "wrap",
                              }}
                            >
                              <strong>
                                {entry.senderRole === "moderator"
                                  ? t("Moderator", "মডারেটর")
                                  : t("Support Team", "সাপোর্ট টিম")}
                              </strong>

                              {entry.createdAt && (
                                <span
                                  style={{
                                    fontSize: 12,
                                    color: "#64748b",
                                  }}
                                >
                                  {new Date(entry.createdAt).toLocaleString(
                                    lang === "bn" ? "bn-BD" : "en-US"
                                  )}
                                </span>
                              )}
                            </div>

                            <p
                              style={{
                                whiteSpace: "pre-wrap",
                                lineHeight: 1.6,
                                margin: "8px 0 0",
                                overflowWrap: "anywhere",
                              }}
                            >
                              {entry.text}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Reply input */}

                      <textarea
                        rows={3}
                        value={replyDrafts[messageId] || ""}
                        onChange={(event) =>
                          setReplyDrafts((previous) => ({
                            ...previous,
                            [messageId]: event.target.value,
                          }))
                        }
                        placeholder={t(
                          "Write your reply...",
                          "আপনার উত্তর লিখুন..."
                        )}
                        style={{
                          ...inputStyle,
                          marginTop: 12,
                          resize: "vertical",
                          fontFamily: "inherit",
                        }}
                      />

                      <button
                        type="button"
                        style={{
                          ...primaryButton,
                          marginTop: 8,
                        }}
                        disabled={
                          saving ||
                          deletingAllMessages ||
                          Boolean(deletingMessageId)
                        }
                        onClick={() => sendReply(message)}
                      >
                        {saving
                          ? t("Saving...", "সংরক্ষণ হচ্ছে...")
                          : t("Send Reply", "উত্তর পাঠান")}
                      </button>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* ==================== Other Sections ==================== */}

        {activeTab === "attendance" && (
          <section style={cardStyle}>
            <h2 style={{ margin: 0 }}>
              {t("Work Attendance", "কাজের উপস্থিতি")}
            </h2>

            <div style={{
              marginTop: 16,
              padding: 16,
              borderRadius: 10,
              background: "#f8fafc",
              border: "1px solid #e5e7eb",
            }}>
              <div style={{ color: "#64748b", fontSize: 12, fontWeight: 700 }}>
                {t("REQUIRED WORK TIME", "প্রয়োজনীয় কাজের সময়")}
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 7 }}>
                {attendanceSettings?.shiftStart && attendanceSettings?.shiftEnd
                  ? `${attendanceSettings.shiftStart} – ${attendanceSettings.shiftEnd}`
                  : t("Not configured by Admin", "Admin এখনো সময় নির্ধারণ করেননি")}
              </div>
              {attendanceSettings?.shiftStart && attendanceSettings?.shiftEnd && (
                <div style={{ color: "#64748b", fontSize: 13, marginTop: 5 }}>
                  {t("Required duration", "মোট কাজের সময়")}:{" "}
                  {attendanceDuration((() => {
                    const [startHour, startMinute] = attendanceSettings.shiftStart.split(":").map(Number);
                    const [endHour, endMinute] = attendanceSettings.shiftEnd.split(":").map(Number);
                    const startMinutes = startHour * 60 + startMinute;
                    let endMinutes = endHour * 60 + endMinute;
                    if (endMinutes <= startMinutes) endMinutes += 24 * 60;
                    return endMinutes - startMinutes;
                  })())}
                </div>            
              )}

              <div
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTop: "1px solid #e5e7eb",
                }}
              >
                <div
                  style={{
                    color: "#64748b",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {t("WEEKLY OFF DAYS", "সাপ্তাহিক ছুটির দিন")}
                </div>

                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    marginTop: 7,
                    color: "#dc2626",
                  }}
                >
                  {getWeeklyOffDaysText(attendanceSettings?.weeklyOffDays)}
                </div>
              </div>
            </div>

            <div style={{
              marginTop: 12,
              padding: 13,
              borderRadius: 10,
              background: "#eff6ff",
              color: "#1e40af",
              fontSize: 13,
              lineHeight: 1.65,
            }}>
              <strong>{t("Work Rules", "কাজের নিয়ম")}</strong>
              <div>
                {t(
                  "কাজ শুরু করলে Present এবং কাজ শেষ করলে End চাপুন।",
                  "কাজ শুরু করলে Present এবং কাজ শেষ করলে End চাপুন।"
                )}
              </div>
            </div>

            {!attendanceSettings?.scheduleEnabled && (
              <p style={{
                color: "#9a3412",
                background: "#fff7ed",
                borderRadius: 8,
                padding: 10,
                margin: "12px 0 0",
                fontSize: 13,
              }}>
                {t(
                  "Attendance is not available until Admin enables and configures your schedule.",
                  "Admin শিডিউল চালু ও নির্ধারণ না করা পর্যন্ত উপস্থিতি দেওয়া যাবে না।"
                )}
              </p>
            )}

            {attendanceLoading && !attendanceLoadedRef.current ? (
              <p style={{ color: "#64748b", marginBottom: 0 }}>
                {t("Loading work time...", "কাজের সময় লোড হচ্ছে...")}
              </p>
            ) : (
              <div style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 16,
              }}>
                {!todayAttendance && (
                  <button
                    type="button"
                    style={successButton}
                    disabled={
                      !!attendanceActionLoading ||
                      !attendanceSettings?.scheduleEnabled ||
                      !attendanceSettings?.shiftStart ||
                      !attendanceSettings?.shiftEnd ||
                      transitionRemainingMs > 0
                    }
                    onClick={() => runAttendanceAction("check-in", "/attendance/check-in")}
                  >
                    {attendanceActionLoading === "check-in"
                      ? t("Please wait...", "অপেক্ষা করুন...")
                      : t("Present", "Present")}
                  </button>
                )}

                {todayAttendance && !todayAttendance.checkOut && (
                  <button
                    type="button"
                    style={dangerButton}
                    disabled={!!attendanceActionLoading}
                    onClick={() => runAttendanceAction("check-out", "/attendance/check-out")}
                  >
                    {attendanceActionLoading === "check-out"
                      ? t("Please wait...", "অপেক্ষা করুন...")
                      : t("End", "End")}
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {visitedTabs.includes("earnings") && (
          <div hidden={activeTab !== "earnings"}>
            <ModeratorEarnings request={request} lang={lang} />
          </div>
        )}

        {activeTab === "profile" && (
          <section style={cardStyle}>
            <h2 style={{ marginTop: 0 }}>{t("My Profile", "আমার প্রোফাইল")}</h2>
            {profileError && <p role="alert" style={{ color: "#dc2626" }}>{profileError}</p>}
            {profileNotice && <p role="status" style={{ color: "#059669" }}>{profileNotice}</p>}
            {profileLoading && !profile ? (
              <p>{t("Loading profile...", "প্রোফাইল লোড হচ্ছে...")}</p>
            ) : profile ? (
              <form onSubmit={saveProfile} style={{ display: "grid", gap: 14, maxWidth: 680 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => profilePictureInputRef.current?.click()}
                    disabled={profileSaving}
                    aria-label={t("Change profile picture", "\u09AA\u09CD\u09B0\u09CB\u09AB\u09BE\u0987\u09B2 \u099B\u09AC\u09BF \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09C1\u09A8")}
                    title={t("Click to change picture", "\u099B\u09AC\u09BF \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09A4\u09C7 \u0995\u09CD\u09B2\u09BF\u0995 \u0995\u09B0\u09C1\u09A8")}
                    style={{ padding: 0, border: "none", background: "transparent", borderRadius: "50%", cursor: profileSaving ? "wait" : "pointer", lineHeight: 0 }}
                  >
                    {profile.profilePictureUrl ? (
                      <img src={profile.profilePictureUrl} alt={t("Profile picture", "\u09AA\u09CD\u09B0\u09CB\u09AB\u09BE\u0987\u09B2 \u099B\u09AC\u09BF")} style={{ width: 104, height: 104, borderRadius: "50%", objectFit: "cover", border: "2px solid #e5e7eb" }} />
                    ) : (
                      <div aria-label={t("Default profile picture", "\u09A1\u09BF\u09AB\u09B2\u09CD\u099F \u09AA\u09CD\u09B0\u09CB\u09AB\u09BE\u0987\u09B2 \u099B\u09AC\u09BF")} style={{ width: 104, height: 104, borderRadius: "50%", display: "grid", placeItems: "center", background: "#e5e7eb", color: "#374151", fontSize: 32, fontWeight: 700 }}>{String(profile.name || "M").trim().charAt(0).toUpperCase()}</div>
                    )}
                  </button>
                  <input
                    ref={profilePictureInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={profileSaving}
                    style={{ display: "none" }}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadProfilePicture(file);
                      event.target.value = "";
                    }}
                  />
                  <div style={{ display: "grid", gap: 7 }}>
                    <strong>{t("Profile picture", "\u09AA\u09CD\u09B0\u09CB\u09AB\u09BE\u0987\u09B2 \u099B\u09AC\u09BF")}</strong>
                    <small style={{ color: "#6b7280" }}>{t("Click the picture to change it. JPG, PNG, WEBP or GIF; maximum 5 MB.", "\u099B\u09AC\u09BF \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0995\u09B0\u09A4\u09C7 \u099B\u09AC\u09BF\u09A4\u09C7 \u0995\u09CD\u09B2\u09BF\u0995 \u0995\u09B0\u09C1\u09A8\u0964 JPG, PNG, WEBP \u09AC\u09BE GIF; \u09B8\u09B0\u09CD\u09AC\u09CB\u099A\u09CD\u099A 5 MB\u0964")}</small>
                  </div>
                </div>
                <label style={{ display: "grid", gap: 6 }}>
                  {t("Full name", "পূর্ণ নাম")}
                  <input required maxLength={100} value={profile.name || ""} style={inputStyle}
                    onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} />
                </label>
                <label style={{ display: "grid", gap: 6 }}>
                  {t("Email (read-only)", "ইমেইল (পরিবর্তনযোগ্য নয়)")}
                  <input value={profile.email || ""} readOnly style={{ ...inputStyle, background: "#f8fafc" }} />
                </label>
                <label style={{ display: "grid", gap: 6 }}>
                  {t("Phone", "ফোন")}
                  <input maxLength={30} value={profile.phone || ""} style={inputStyle}
                    onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} />
                </label>
                <h3 style={{ margin: "8px 0 0" }}>{t("Address", "ঠিকানা")}</h3>
                {[
                  ["addressLine", "Address line", "ঠিকানা"],
                  ["city", "City", "শহর"],
                  ["postalCode", "Postal code", "পোস্টাল কোড"],
                  ["country", "Country", "দেশ"],
                ].map(([key, en, bn]) => (
                  <label key={key} style={{ display: "grid", gap: 6 }}>
                    {t(en, bn)}
                    <input maxLength={key === "addressLine" ? 300 : 100}
                      value={profile.address?.[key] || ""} style={inputStyle}
                      onChange={(event) => setProfile((current) => ({
                        ...current,
                        address: { ...(current.address || {}), [key]: event.target.value },
                      }))} />
                  </label>
                ))}
                <button type="submit" style={primaryButton} disabled={profileSaving}>
                  {profileSaving ? t("Saving...", "সংরক্ষণ হচ্ছে...") : t("Save profile", "প্রোফাইল সংরক্ষণ")}
                </button>
              </form>
            ) : !profileLoading ? (
              <button type="button" style={buttonStyle} onClick={() => void loadProfile()}>
                {t("Retry", "আবার চেষ্টা করুন")}
              </button>
            ) : null}
          </section>
        )}

        {activeTab === "sales" && (
          <section style={cardStyle}>
            <h2 style={{ marginTop: 0 }}>{title}</h2>
            <p style={{ color: "#6b7280", lineHeight: 1.7 }}>
              {t("Sales is not connected yet.", "Sales এখনো সংযুক্ত করা হয়নি।")}
            </p>
          </section>
        )}      </div>
      <FloatingCalculator />
    </DashboardLayout>
  );
}


