import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../shared/DashboardLayout";
import { logoutAuthSession, getAccessToken, authFetch } from "../../utils/authSession";
import FloatingCalculator from "../shared/FloatingCalculator";
import AdminModeratorEarnings from "./AdminModeratorEarnings";
import PathaoBookingPanel from "./PathaoBookingPanel";
import CourierProviderSettings from "./CourierProviderSettings";
import SupplyDashboard from "../shared/SupplyDashboard";
import SupplyStockDashboard from "../shared/SupplyStockDashboard";
import AdminBarcodeManager from "./AdminBarcodeManager";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

const cardStyle = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 14,
  padding: 20,
  minWidth: 0,
};

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  boxSizing: "border-box",
  fontSize: 14,
  background: "#fff",
};

const buttonStyle = {
  padding: "9px 13px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  background: "#fff",
  color: "#111827",
  cursor: "pointer",
  fontWeight: 600,
  fontSize: 13,
};

const primaryButtonStyle = {
  ...buttonStyle,
  background: "#2563eb",
  borderColor: "#2563eb",
  color: "#fff",
};

const dangerButtonStyle = {
  ...buttonStyle,
  background: "#dc2626",
  borderColor: "#dc2626",
  color: "#fff",
};

const successButtonStyle = {
  ...buttonStyle,
  background: "#059669",
  borderColor: "#059669",
  color: "#fff",
};

function formatBDT(value) {
  const amount = Number(value || 0);
  return `à§³${amount.toLocaleString("en-BD")}`;
}

function getId(item) {
  return item?._id || item?.id;
}

function getOrderStatus(order) {
  return String(order?.status || "pending").toLowerCase();
}

function getOrderCustomer(order) {
  return (
    order?.customer?.name ||
    order?.user?.name ||
    order?.customerName ||
    order?.name ||
    "Customer"
  );
}

function getOrderTotal(order) {
  return order?.total ?? order?.totalAmount ?? order?.amount ?? 0;
}

function getOrderList(data) {
  if (Array.isArray(data)) return data;
  return data?.orders || data?.items || data?.data || [];
}

function getUserList(data) {
  if (Array.isArray(data)) return data;
  return data?.users || data?.items || data?.data || [];
}

function readAdminTabCache() {
  const allowedTabs = [
    "orders",
    "users",
    "moderatorApplications",
    "moderatorWork",
    "moderatorEarnings",
    "stock",
    "supplyStock",
    "messages",
    "paymentDelivery",
    "courier",
    "history",
    "generalSettings",
  ];

  try {
    const savedTab = window.localStorage.getItem("prebotix-admin-active-tab-v1");
    return allowedTabs.includes(savedTab) ? savedTab : "orders";
  } catch {
    return "orders";
  }
}

function readSavedModeratorShiftId() {
  try {
    return window.localStorage.getItem("prebotix-admin-moderator-selected-shift-v1") || "";
  } catch {
    return "";
  }
}

function getModeratorShiftForm(shift) {
  return {
    shiftStart: shift?.shiftSettings?.shiftStart || "",
    shiftEnd: shift?.shiftSettings?.shiftEnd || "",
    weeklyOffDays: Array.isArray(shift?.shiftSettings?.weeklyOffDays)
      ? shift.shiftSettings.weeklyOffDays
      : [],
    lateGraceMinutes: Number(shift?.shiftSettings?.lateGraceMinutes || 0),
  };
}

function readAdminListCache(key) {
  try {
    const cached = window.localStorage.getItem(key);
    const parsed = cached ? JSON.parse(cached) : null;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAdminListCache(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn("Could not save admin list cache:", err);
  }
}

function readAdminSettingsCache(key, fallback) {
  try {
    const cached = window.localStorage.getItem(key);
    const parsed = cached ? JSON.parse(cached) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? { ...fallback, ...parsed }
      : fallback;
  } catch {
    return fallback;
  }
}

function hasAdminSettingsCache(key) {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || "null");
    return !!parsed && typeof parsed === "object" && !Array.isArray(parsed);
  } catch {
    return false;
  }
}

function saveAdminSettingsCache(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn("Could not save admin settings cache:", err);
  }
}
function isMessageInDateRange(createdAt, filter, startDate, endDate) {
  if (filter === "all") return true;
  if (!createdAt) return false;

  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return false;

  const now = new Date();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  if (filter === "today") {
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return date >= today && date < tomorrow;
  }

  if (filter === "7days" || filter === "30days") {
    const from = new Date(today);
    from.setDate(from.getDate() - (filter === "7days" ? 6 : 29));
    return date >= from && date <= now;
  }

  if (filter === "custom") {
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


function SectionTitle({ children, right }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 16,
      }}
    >
      <h2 style={{ fontSize: 18, margin: 0 }}>{children}</h2>
      {right}
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div
      style={{
        padding: 24,
        textAlign: "center",
        color: "#6b7280",
        background: "#f9fafb",
        borderRadius: 10,
      }}
    >
      {children}
    </div>
  );
}

export default function AdminDashboard({
  websiteName: initialWebsiteName = "PreBotix",
  lang = "en",
  setLang,
  mobileOpen = false,
  setMobileOpen,
}) {
  const navigate = useNavigate();

  const [tab, setTab] = useState(readAdminTabCache);
  const [visitedTabs, setVisitedTabs] = useState(() => new Set([tab]));
  const loadedAdminTabsRef = useRef(new Set());

  const [orders, setOrders] = useState(() =>
    readAdminListCache("prebotix-admin-orders-v1")
  );
  const [orderHistory, setOrderHistory] = useState(() =>
    readAdminListCache("prebotix-admin-history-v1")
  );
  const [historySearch, setHistorySearch] = useState("");
  const [historyDateFilter, setHistoryDateFilter] = useState("all");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyActionId, setHistoryActionId] = useState("");
  const [deletingAllHistory, setDeletingAllHistory] = useState(false);
  const [users, setUsers] = useState(() =>
    readAdminListCache("prebotix-admin-users-v1")
  );
  const [messages, setMessages] = useState(() =>
    readAdminListCache("prebotix-admin-messages-v1")
  );
  const [stockProducts, setStockProducts] = useState(() => {
    try {
      const cached = window.localStorage.getItem("prebotix-admin-stock-catalog-v1");
      const parsed = cached ? JSON.parse(cached) : null;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [stockCatalogLoaded, setStockCatalogLoaded] = useState(false);
  const [stockNotifications, setStockNotifications] = useState([]);
  const [loadingStock, setLoadingStock] = useState(false);
  const [deletingStockNotificationId, setDeletingStockNotificationId] = useState("");
  const [deletingAllStockNotifications, setDeletingAllStockNotifications] = useState(false);
  const [stockEditId, setStockEditId] = useState(null);
  const [stockEditValue, setStockEditValue] = useState("");
  const [stockSearch, setStockSearch] = useState("");
  const [barcodeManagerProductId, setBarcodeManagerProductId] = useState("");
  const [barcodeManagerOpenVersion, setBarcodeManagerOpenVersion] = useState(0);
  const [stockSavingId, setStockSavingId] = useState(null);
  const [orderBarcodeValues, setOrderBarcodeValues] = useState({});
  const [scanningBarcodeOrderId, setScanningBarcodeOrderId] = useState("");
  const [visibilitySavingId, setVisibilitySavingId] = useState(null);
  const [paymentDeliverySettings, setPaymentDeliverySettings] = useState(() => readAdminSettingsCache("prebotix-admin-payment-delivery-v1", {
    paymentMethods: [],
    deliveryZones: [],
    freeDeliveryThreshold: 0,
    codFee: 0,
    checkoutTitle: "Payment & Delivery",
    checkoutTitleBn: "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦“ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿",
    checkoutInstructions: "",
    checkoutInstructionsBn: "",
  }));
  
  const [loadingPaymentDelivery, setLoadingPaymentDelivery] = useState(false);
  const [paymentDeliverySettingsLoaded, setPaymentDeliverySettingsLoaded] = useState(true)
  const [generalSettings, setGeneralSettings] = useState(() => readAdminSettingsCache("prebotix-admin-general-settings-v1", {
    websiteName: initialWebsiteName || "PreBotix",
    logo: "",
    favicon: "",
    siteDescription: "",
  }));
  const [announcementSettings, setAnnouncementSettings] = useState(() => readAdminSettingsCache("prebotix-admin-announcements-v1", {
  announcement: "",
  announcementBn: "",
  announcement1: "",
  announcement1Bn: "",
}));

const [savingAnnouncements, setSavingAnnouncements] = useState(false);
  const [loadingGeneralSettings, setLoadingGeneralSettings] = useState(false);
  const [generalSettingsLoaded, setGeneralSettingsLoaded] = useState(true)
  const [savingGeneralSettings, setSavingGeneralSettings] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState("");

  const [moderatorApplicationsEnabled, setModeratorApplicationsEnabled] = useState(false);
  const [savingModeratorApplicationsEnabled, setSavingModeratorApplicationsEnabled] = useState(false);
  const [moderatorApplications, setModeratorApplications] = useState([]);
  const [loadingModeratorApplications, setLoadingModeratorApplications] = useState(false);
  const [moderatorApplicationActionId, setModeratorApplicationActionId] = useState("");

  const [moderatorWorkSettings, setModeratorWorkSettings] = useState(() =>
    readAdminSettingsCache("prebotix-admin-moderator-work-settings-v1", {
      scheduleEnabled: false,
      timezone: "Asia/Dhaka",
      transitionGapMinutes: 0,
    })
  );
  const [moderatorAttendance, setModeratorAttendance] = useState(() =>
    readAdminListCache("prebotix-admin-moderator-attendance-v1")
  );
  const [deletingAttendanceId, setDeletingAttendanceId] = useState("");
  const [deletingAllAttendance, setDeletingAllAttendance] = useState(false);
  const [loadingModeratorWork, setLoadingModeratorWork] = useState(false);
  const [savingModeratorWork, setSavingModeratorWork] = useState(false);
  const [moderatorAttendanceDate, setModeratorAttendanceDate] = useState("");
  const [moderatorShiftList, setModeratorShiftList] = useState(() =>
    readAdminListCache("prebotix-admin-moderator-shifts-v1")
  );
  const [selectedModeratorShiftId, setSelectedModeratorShiftId] = useState(() => {
    const cachedShifts = readAdminListCache("prebotix-admin-moderator-shifts-v1");
    const savedId = readSavedModeratorShiftId();
    if (savedId && cachedShifts.some((item) => String(item._id) === String(savedId))) {
      return String(savedId);
    }
    return cachedShifts[0]?._id ? String(cachedShifts[0]._id) : "";
  });
  const [selectedModeratorShift, setSelectedModeratorShift] = useState(() => {
    const cachedShifts = readAdminListCache("prebotix-admin-moderator-shifts-v1");
    const savedId = readSavedModeratorShiftId();
    const selected = cachedShifts.find((item) => String(item._id) === String(savedId))
      || cachedShifts[0];
    return getModeratorShiftForm(selected);
  });
  const [savingModeratorPersonalShift, setSavingModeratorPersonalShift] = useState(false);
  useEffect(() => {
    try {
      window.localStorage.setItem("prebotix-admin-active-tab-v1", tab);
    } catch (err) {
      console.warn("Could not save active admin tab:", err);
    }
  }, [tab]);

  useEffect(() => {
    saveAdminSettingsCache("prebotix-admin-moderator-work-settings-v1", moderatorWorkSettings);
  }, [moderatorWorkSettings]);

  useEffect(() => {
    saveAdminListCache("prebotix-admin-moderator-attendance-v1", moderatorAttendance);
  }, [moderatorAttendance]);

  useEffect(() => {
    saveAdminListCache("prebotix-admin-moderator-shifts-v1", moderatorShiftList);
  }, [moderatorShiftList]);

  useEffect(() => {
    try {
      if (selectedModeratorShiftId) {
        window.localStorage.setItem(
          "prebotix-admin-moderator-selected-shift-v1",
          selectedModeratorShiftId
        );
      } else {
        window.localStorage.removeItem("prebotix-admin-moderator-selected-shift-v1");
      }
    } catch (err) {
      console.warn("Could not save selected moderator:", err);
    }
  }, [selectedModeratorShiftId]);

  useEffect(() => {
    if (!generalSettingsLoaded) return;
    saveAdminSettingsCache("prebotix-admin-general-settings-v1", generalSettings);
    saveAdminSettingsCache("prebotix-admin-announcements-v1", announcementSettings);
  }, [generalSettings, announcementSettings, generalSettingsLoaded]);

  useEffect(() => {
    if (!paymentDeliverySettingsLoaded) return;
    saveAdminSettingsCache("prebotix-admin-payment-delivery-v1", paymentDeliverySettings);
  }, [paymentDeliverySettings, paymentDeliverySettingsLoaded]);

  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pathaoPanelOrderId, setPathaoPanelOrderId] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");


  const [orderFilter, setOrderFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [messageDateFilter, setMessageDateFilter] = useState("all");
  const [messageStartDate, setMessageStartDate] = useState("");
  const [messageEndDate, setMessageEndDate] = useState("");
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [deletingAllMessages, setDeletingAllMessages] = useState(false);
  const [moderatorDashboardTabs, setModeratorDashboardTabs] = useState({
    dashboard: true, orders: true, courier: true, supply: true, supplyStock: true, history: true, messages: true,
    sales: true, attendance: true, earnings: true, profile: true,
  });
  const [loadingModeratorDashboardTabs, setLoadingModeratorDashboardTabs] = useState(false);
  const [savingModeratorDashboardTabs, setSavingModeratorDashboardTabs] = useState(false);

  const [deletingOrderId, setDeletingOrderId] = useState("");
  const [deletingAllOrders, setDeletingAllOrders] = useState(false);

  const t = (en, bn) => (lang === "bn" ? bn : en);

  const handleLogout = () => {
    void logoutAuthSession();
    navigate("/", { replace: true });
    window.location.reload();
  };

  const request = useCallback(async (path, options = {}) => {
    const token = getAccessToken();

    if (!token) {
      throw new Error("Your session has expired. Please log in again.");
    }

    const response = await authFetch(`${API}/api/admin${path}`, {
      ...options,
      headers: {
        ...options.headers,
        "Content-Type": "application/json",
      },
    });

    const raw = await response.text();
    let data = {};

    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      data = { message: raw };
    }

    if (!response.ok) {
      throw new Error(
        data?.message || data?.error || `Request failed (${response.status})`
      );
    }

    return data;
  }, []);

  const loadModeratorDashboardTabs = useCallback(async () => {
    setLoadingModeratorDashboardTabs(true);
    try {
      const data = await request("/moderator-dashboard-settings");
      if (data?.tabs) setModeratorDashboardTabs((current) => ({ ...current, ...data.tabs }));
      return true;
    } catch (err) {
      setError(err.message || "Could not load Moderator Dashboard permissions.");
      return false;
    } finally {
      setLoadingModeratorDashboardTabs(false);
    }
  }, [request]);

  const saveModeratorDashboardTabs = useCallback(async () => {
    setSavingModeratorDashboardTabs(true);
    setError("");
    setMessage("");
    try {
      const data = await request("/moderator-dashboard-settings", {
        method: "PUT",
        body: JSON.stringify({ tabs: moderatorDashboardTabs }),
      });
      if (data?.tabs) setModeratorDashboardTabs((current) => ({ ...current, ...data.tabs }));
      setMessage("Moderator Dashboard permissions saved successfully.");
    } catch (err) {
      setError(err.message || "Could not save Moderator Dashboard permissions.");
    } finally {
      setSavingModeratorDashboardTabs(false);
    }
  }, [request, moderatorDashboardTabs]);

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingOrders(true);

    try {
      const data = await request("/orders");
      const nextOrders = getOrderList(data);
      setOrders(nextOrders);
      saveAdminListCache("prebotix-admin-orders-v1", nextOrders);
      return true;
    } catch (err) {
      if (!silent) setError(err.message || "Could not load orders.");
      return false;
    } finally {
      if (!silent) setLoadingOrders(false);
    }
  }, [request]);

  const deleteCourierOrder = useCallback(async (orderId) => {
    if (!orderId) return;


    setError("");
    setMessage("");

    try {
      await request(`/courier-orders/${encodeURIComponent(orderId)}`, {
        method: "DELETE",
      });

      setMessage(t("Courier order deleted.", "à¦•à§à¦°à¦¿à¦¯à¦¼à¦¾à¦° à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤"));
      await loadOrders();
    } catch (err) {
      setError(err.message || "Could not delete courier order.");
    }
  }, [request, loadOrders, lang]);

 const deleteAllCourierOrders = useCallback(async () => {
   const typed = window.prompt("Permanently delete all courier orders? Type DELETE to confirm.");
   if (String(typed || "").trim() !== "DELETE") return;
  setError("");
  setMessage("");

  try {
    await request("/courier-orders", {
      method: "DELETE",
      body: JSON.stringify({ confirmation: "DELETE" }),
    });

    setMessage(
      t(
        "All courier orders deleted successfully.",
        "à¦¸à¦¬ à¦•à§à¦°à¦¿à¦¯à¦¼à¦¾à¦° à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤"
      )
    );
    await loadOrders();
  } catch (err) {
    setError(err.message || "Could not delete courier orders.");
  }
}, [request, loadOrders, lang]);
  const loadOrderHistory = useCallback(async ({ silent = false } = {}) => {
  if (!silent) setHistoryLoading(true);

  try {
    const data = await request("/order-history");
    const nextHistory = Array.isArray(data)
      ? data
      : data?.history || data?.items || data?.data || [];
    setOrderHistory(nextHistory);
    saveAdminListCache("prebotix-admin-history-v1", nextHistory);
  } catch (err) {
    if (!silent) setError(err.message || "Could not load order history.");
  } finally {
    if (!silent) setHistoryLoading(false);
  }
}, [request]);

const completeOrder = async (order) => {
  const orderId = getId(order);

  if (!orderId) {
    setError("Order ID is missing.");
    return;
  }

  const paymentStatus = String(order?.paymentStatus || "unpaid").toLowerCase();

  if (
    getOrderStatus(order) !== "delivered" ||
    paymentStatus !== "paid"
  ) {
    setError("Only delivered and paid orders can be completed.");
    return;
  }

  setHistoryActionId(orderId);
  setError("");
  setMessage("");

  try {
    await request(`/orders/${orderId}/done`, { method: "POST" });
    setMessage("Order added to History successfully.");
    await Promise.all([loadOrders(), loadOrderHistory()]);
  } catch (err) {
    setError(err.message || "Could not complete this order.");
  } finally {
    setHistoryActionId("");
  }
};

const deleteHistoryEntry = async (historyId) => {

  setHistoryActionId(historyId);
  setError("");

  try {
    await request(`/order-history/${historyId}`, { method: "DELETE" });
    setOrderHistory((previous) =>
      previous.filter((item) => item._id !== historyId)
    );
    setMessage("History entry deleted. The original order was not deleted.");
  } catch (err) {
    setError(err.message || "Could not delete History entry.");
  } finally {
    setHistoryActionId("");
  }
};

const deleteAllHistory = async () => {
   const typed = window.prompt("Permanently clear all order history? Type DELETE to confirm.");
   if (String(typed || "").trim() !== "DELETE") return;

  setDeletingAllHistory(true);
  setError("");

  try {
    await request("/order-history", {
      method: "DELETE",
      body: JSON.stringify({ confirmation: "DELETE" }),
    });
    setOrderHistory([]);
    setMessage("All History entries deleted.");
  } catch (err) {
    setError(err.message || "Could not delete Order History.");
  } finally {
    setDeletingAllHistory(false);
  }
};

  const loadUsers = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingUsers(true);

    try {
      const data = await request("/users");
      const nextUsers = getUserList(data);
      setUsers(nextUsers);
      saveAdminListCache("prebotix-admin-users-v1", nextUsers);
    } catch (err) {
      if (!silent) setError(err.message || "Could not load users.");
    } finally {
      if (!silent) setLoadingUsers(false);
    }
  }, [request]);

  const loadMessages = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingMessages(true);
    try {
      const data = await request("/messages");
      const nextMessages = Array.isArray(data.messages) ? data.messages : [];
      setMessages(nextMessages);
      saveAdminListCache("prebotix-admin-messages-v1", nextMessages);
      return true;
    } catch (err) {
      if (!silent) setError(err.message || "Could not load messages.");
      return false;
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, [request]);


  useEffect(() => {
    if (!stockCatalogLoaded) return;

    try {
      window.localStorage.setItem(
        "prebotix-admin-stock-catalog-v1",
        JSON.stringify(stockProducts)
      );
    } catch (err) {
      console.warn("Could not cache stock catalog:", err);
    }
  }, [stockProducts, stockCatalogLoaded]);
  const loadStockNotifications = useCallback(async ({ silent = false } = {}) => {
    try {
      const data = await request("/stock-notifications");
      setStockNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      return true;
    } catch (err) {
      if (!silent) setError(err.message || "Could not load stock notifications.");
      return false;
    }
  }, [request]);

  const loadStockCatalog = useCallback(async ({ silent = false } = {}) => {
    let hasCachedCatalog = false;
    try {
      const cached = window.localStorage.getItem("prebotix-admin-stock-catalog-v1");
      hasCachedCatalog = cached !== null && Array.isArray(JSON.parse(cached));
    } catch {
      hasCachedCatalog = false;
    }

    if (!silent && !hasCachedCatalog) setLoadingStock(true);
    if (!silent) setError("");

    try {
      const productData = await request("/products");
      setStockProducts(Array.isArray(productData.products) ? productData.products : []);
      setStockCatalogLoaded(true);
    } catch (err) {
      if (!silent) setError(err.message || "Could not load product stock catalog.");
    }

    try {
      const notificationData = await request("/stock-notifications");
      setStockNotifications(Array.isArray(notificationData.notifications) ? notificationData.notifications : []);
    } catch (err) {
      if (!silent) console.warn("Could not load stock notifications:", err);
    } finally {
      if (!silent) setLoadingStock(false);
    }
  }, [request]);

  const deleteStockNotification = async (item) => {
  const id = String(item?._id || "");

  if (!id || deletingStockNotificationId || deletingAllStockNotifications) return;

  setDeletingStockNotificationId(id);
  setError("");

  try {
    await request(`/stock-notifications/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    setStockNotifications((prev) =>
      prev.filter((notification) => String(notification._id) !== id)
    );

    setMessage(t("Notify Me request deleted.", "Notify Me à¦…à¦¨à§à¦°à§‹à¦§ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤"));
  } catch (err) {
    setError(err.message || "Could not delete Notify Me request.");
  } finally {
    setDeletingStockNotificationId("");
  }
};

  const deleteAllStockNotifications = async () => {
    if (deletingAllStockNotifications || deletingStockNotificationId) return;
    if (!stockNotifications.length) return;

    setDeletingAllStockNotifications(true);
    setError("");

    try {
      await request("/stock-notifications/bulk", {
        method: "DELETE",
      });

      setStockNotifications([]);
      setMessage(t(
        "All Notify Me requests deleted.",
        "à¦¸à¦¬ Notify Me à¦…à¦¨à§à¦°à§‹à¦§ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤"
      ));
    } catch (err) {
      setError(err.message || "Could not delete Notify Me requests.");
    } finally {
      setDeletingAllStockNotifications(false);
    }
  };

  const saveStockQuantity = useCallback(async (product) => {
    const productId = String(product.id);
    const newStock = Number(stockEditValue);

    if (!Number.isSafeInteger(newStock) || newStock < 0) {
      setError(t("Enter a valid stock quantity (0 or more).", "à¦¸à¦ à¦¿à¦• à¦¸à§à¦Ÿà¦• à¦¸à¦‚à¦–à§à¦¯à¦¾ à¦²à¦¿à¦–à§à¦¨ (à§¦ à¦¬à¦¾ à¦¤à¦¾à¦° à¦¬à§‡à¦¶à¦¿)à¥¤"));
      return;
    }

    setStockSavingId(productId);
    setError("");
    setMessage("");

    try {
      const data = await request(`/products/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        body: JSON.stringify({ stock: newStock }),
      });

      const updatedProduct = data.product || data.data?.product || null;

      setStockProducts((previous) =>
        previous.map((item) =>
          String(item.id) === productId
            ? { ...item, ...(updatedProduct || {}), stock: newStock }
            : item
        )
      );

      setStockEditId(null);
      setStockEditValue("");
      setMessage(t("Stock quantity updated.", "à¦¸à§à¦Ÿà¦•à§‡à¦° à¦ªà¦°à¦¿à¦®à¦¾à¦£ à¦†à¦ªà¦¡à§‡à¦Ÿ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤"));
    } catch (err) {
      setError(err.message || "Could not update stock quantity.");
    } finally {
      setStockSavingId(null);
    }
  }, [request, stockEditValue, t]);

  const toggleStockAvailability = useCallback(async (product) => {
    const productId = String(product.id);
    const newStock = Number(product.stock) > 0 ? 0 : 1;

    setStockSavingId(productId);
    setError("");
    setMessage("");

    try {
      const data = await request(`/products/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        body: JSON.stringify({ stock: newStock }),
      });

      const updatedProduct = data.product || data.data?.product || null;

      setStockProducts((previous) =>
        previous.map((item) =>
          String(item.id) === productId
            ? { ...item, ...(updatedProduct || {}), stock: newStock }
            : item
        )
      );

      setMessage(
        newStock > 0
          ? t("Product marked In Stock.", "à¦ªà¦£à§à¦¯à¦Ÿà¦¿ à¦¸à§à¦Ÿà¦•à§‡ à¦†à¦›à§‡ à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦¸à§‡à¦Ÿ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤")
          : t("Product marked Out of Stock.", "à¦ªà¦£à§à¦¯à¦Ÿà¦¿ à¦¸à§à¦Ÿà¦• à¦¶à§‡à¦· à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦¸à§‡à¦Ÿ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤")
      );
    } catch (err) {
      setError(err.message || "Could not update stock availability.");
    } finally {
      setStockSavingId(null);
    }
  }, [request, t]);


  const toggleProductVisibility = useCallback(async (product) => {
    // MongoDB _id never changes when a product is hidden or unhidden.
    const productId = String(product._id || product.id);
    const rowKey = String(product._id || product.id);
    const newActive = product.active === false;

    setVisibilitySavingId(rowKey);
    setError("");
    setMessage("");

    try {
      const data = await request(`/products/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        body: JSON.stringify({ active: newActive }),
      });

      const updatedProduct = data.product || data.data?.product || null;

      setStockProducts((previous) =>
        previous.map((item) =>
          String(item._id || item.id) === rowKey
            ? { ...item, ...(updatedProduct || {}), active: newActive }
            : item
        )
      );

      setMessage(
        newActive
          ? t("Product is now visible in the shop.", "à¦ªà¦£à§à¦¯à¦Ÿà¦¿ à¦à¦–à¦¨ à¦¶à¦ªà§‡ à¦¦à§‡à¦–à¦¾ à¦¯à¦¾à¦¬à§‡à¥¤")
          : t("Product hidden from the shop.", "à¦ªà¦£à§à¦¯à¦Ÿà¦¿ à¦¶à¦ª à¦¥à§‡à¦•à§‡ à¦²à§à¦•à¦¾à¦¨à§‹ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤")
      );
    } catch (err) {
      setError(err.message || "Could not update product visibility.");
    } finally {
      setVisibilitySavingId(null);
    }
  }, [request, t]);

  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyVisibility, setReplyVisibility] = useState({});
  const [replyingId, setReplyingId] = useState(null);

  const replyToMessage = useCallback(async (item) => {
    const id = item._id || item.id;
    const reply = (replyDrafts[id] || "").trim();
    const visibility = replyVisibility[id] || "public";

    if (!reply) {
      setError(t("Please write a reply first.", "à¦†à¦—à§‡ à¦‰à¦¤à§à¦¤à¦° à¦²à¦¿à¦–à§à¦¨à¥¤"));
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await request(`/messages/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          reply,
          visibility,
          status: "replied",
        }),
      });

      setReplyDrafts((prev) => ({ ...prev, [id]: "" }));
      setReplyVisibility((prev) => ({ ...prev, [id]: "public" }));
      setReplyingId(null);

      setMessage(
        visibility === "private"
          ? t(
            "Private reply saved. Moderator cannot see it.",
            "à¦ªà§à¦°à¦¾à¦‡à¦­à§‡à¦Ÿ à¦‰à¦¤à§à¦¤à¦° à¦¸à¦‚à¦°à¦•à§à¦·à¦¿à¦¤ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤ à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦¦à§‡à¦–à¦¤à§‡ à¦ªà¦¾à¦°à¦¬à§‡à¦¨ à¦¨à¦¾à¥¤"
          )
          : t("Reply sent successfully.", "à¦‰à¦¤à§à¦¤à¦° à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤")
      );

      await loadMessages();
    } catch (err) {
      setError(err.message || t("Could not send reply.", "à¦‰à¦¤à§à¦¤à¦° à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤"));
    } finally {
      setSaving(false);
    }
  }, [replyDrafts, replyVisibility, request, loadMessages, lang]);

const deleteFullMessage = async (item) => {
  const id = getId(item);

  if (!id || deletingMessageId || deletingAllMessages) return;

  setDeletingMessageId(id);
  setError("");
  setMessage("");

  try {
    await request(`/messages/${id}`, {
      method: "DELETE",
    });

    setMessages((prev) =>
      prev.filter((messageItem) => String(getId(messageItem)) !== String(id))
    );

    setReplyDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    setReplyVisibility((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    if (String(replyingId) === String(id)) {
      setReplyingId(null);
    }

    setMessage(
      t(
        "Customer message and all replies deleted.",
        "à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦®à§‡à¦¸à§‡à¦œ à¦“ à¦¸à¦¬ à¦‰à¦¤à§à¦¤à¦° à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤"
      )
    );
  } catch (err) {
    setError(
      err.message ||
        t(
          "Could not delete customer message.",
          "à¦®à§‡à¦¸à§‡à¦œ à¦®à§à¦›à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤"
        )
    );
  } finally {
    setDeletingMessageId(null);
  }
};


const deleteFilteredMessages = async () => {
  if (deletingAllMessages || deletingMessageId) return;

  const ids = filteredMessages.map(getId).filter(Boolean);

  if (ids.length === 0) return;

  setDeletingAllMessages(true);
  setError("");
  setMessage("");

  try {
    for (let i = 0; i < ids.length; i += 200) {
      await request("/messages/bulk", {
        method: "DELETE",
        body: JSON.stringify({ ids: ids.slice(i, i + 200), confirmation: "DELETE" }),
      });
    }

    const deletedIds = new Set(ids);

    setMessages((prev) =>
      prev.filter((item) => !deletedIds.has(getId(item)))
    );

    setReplyDrafts((prev) => {
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });

    setReplyVisibility((prev) => {
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });

    setReplyingId(null);

    setMessage(
      t(
        `${ids.length} customer messages and their replies deleted.`,
        `${ids.length}à¦Ÿà¦¿ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦®à§‡à¦¸à§‡à¦œ à¦“ à¦¸à¦¬ à¦‰à¦¤à§à¦¤à¦° à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤`
      )
    );
  } catch (err) {
    setError(
      err.message ||
        t("Could not delete filtered messages.", "à¦®à§‡à¦¸à§‡à¦œ à¦®à§à¦›à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤")
    );
    await loadMessages();
  } finally {
    setDeletingAllMessages(false);
  }
};



  const loadGeneralSettings = useCallback(async () => {
    setLoadingGeneralSettings(true);
    setError("");

    try {
      const data = await request("/storefront-settings");
      setGeneralSettings({
        websiteName: data?.settings?.general?.websiteName || "PreBotix",
        logo: data?.settings?.general?.logo || "",
        favicon: data?.settings?.general?.favicon || "",
        siteDescription: data?.settings?.general?.siteDescription || "",
      });
      setAnnouncementSettings({
        announcement: data?.settings?.announcement || "",
        announcementBn: data?.settings?.announcementBn || "",
        announcement1: data?.settings?.announcement1 || "",
        announcement1Bn: data?.settings?.announcement1Bn || "",
      });
      setModeratorApplicationsEnabled(Boolean(data?.settings?.moderatorApplicationsEnabled));
    } catch (err) {
      setError(err.message || "Could not load general settings.");
    } finally {
      setLoadingGeneralSettings(false);
    }
  }, [request]);

  const loadModeratorApplications = useCallback(async () => {
    setLoadingModeratorApplications(true);
    setError("");

    try {
      const data = await request("/moderator-applications");
      setModeratorApplications(
        Array.isArray(data?.applications) ? data.applications : []
      );
      return true;
    } catch (err) {
      setError(err.message || "Could not load moderator applications.");
      return false;
    } finally {
      setLoadingModeratorApplications(false);
    }
  }, [request]);

  const saveModeratorApplicationsSetting = async (enabled) => {
    setSavingModeratorApplicationsEnabled(true);
    setError("");
    setMessage("");

    try {
      const data = await request("/storefront-settings", {
        method: "PUT",
        body: JSON.stringify({
          moderatorApplicationsEnabled: enabled,
        }),
      });

      setModeratorApplicationsEnabled(
        Boolean(data?.settings?.moderatorApplicationsEnabled ?? enabled)
      );

      setMessage(
        enabled
          ? "Moderator applications enabled successfully."
          : "Moderator applications disabled successfully."
      );
    } catch (err) {
      setError(err.message || "Could not update moderator application setting.");
    } finally {
      setSavingModeratorApplicationsEnabled(false);
    }
  };

  const downloadModeratorApplicationCv = async (application) => {
    try {
      setError("");

      const response = await authFetch(
        `${API}/api/admin/moderator-applications/${application._id}/cv`
      );

      if (!response.ok) {
        let data = {};
        try {
          data = await response.json();
        } catch {
          // Keep the fallback message.
        }
        throw new Error(data?.message || "Could not download CV.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = String(application.cvName || "moderator-application-cv")
        .replace(/[\\/\r\n"]/g, "_");

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message || "Could not download CV.");
    }
  };

  const reviewModeratorApplication = async (application, action) => {
    if (!application?._id || !["approve", "reject"].includes(action)) return;

    const confirmed = window.confirm(
      action === "approve"
        ? `Approve moderator application from ${application.name}?`
        : `Reject moderator application from ${application.name}?`
    );

    if (!confirmed) return;

    setModeratorApplicationActionId(application._id);
    setError("");
    setMessage("");

    try {
      const data = await request(
        `/moderator-applications/${application._id}/${action}`,
        { method: "PATCH" }
      );

      setMessage(data?.message || `Application ${action}d successfully.`);
      await loadModeratorApplications();
    } catch (err) {
      setError(err.message || `Could not ${action} application.`);
    } finally {
      setModeratorApplicationActionId("");
    }
  };

  const saveGeneralSettings = async () => {
    setSavingGeneralSettings(true);
    setError("");
    setMessage("");

    try {
      const data = await request("/storefront-settings", {
        method: "PUT",
        body: JSON.stringify({ general: generalSettings }),
      });

      const savedGeneral = {
        websiteName: data?.settings?.general?.websiteName || generalSettings.websiteName,
        logo: data?.settings?.general?.logo || "",
        favicon: data?.settings?.general?.favicon || "",
        siteDescription: data?.settings?.general?.siteDescription || "",
      };
      setGeneralSettings(savedGeneral);
      const fullSettings = data?.settings || {};
      try {
        const cached = JSON.parse(window.localStorage.getItem("prebotix-storefront-settings-v1") || "{}");
        const merged = { ...cached, ...fullSettings, general: savedGeneral };
        window.localStorage.setItem("prebotix-storefront-settings-v1", JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent("prebotix:storefront-settings-updated", { detail: { settings: merged } }));
      } catch {}
      setMessage("General settings saved successfully.");
    } catch (err) {
      setError(err.message || "Could not save general settings.");
    } finally {
      setSavingGeneralSettings(false);
    }
  };

  const saveAnnouncementSettings = async () => {
  setSavingAnnouncements(true);
  setError("");
  setMessage("");

  try {
    await request("/storefront-settings", {
      method: "PUT",
      body: JSON.stringify(announcementSettings),
    });

    setMessage("Announcement settings saved successfully.");
  } catch (err) {
    setError(err.message || "Could not save announcements.");
  } finally {
    setSavingAnnouncements(false);
  }
};

  const uploadGeneralAsset = async (asset, file) => {
    if (!file) return;

    setUploadingAsset(asset);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("image", file);

      const response = await authFetch(
        `${API}/api/admin/storefront-settings/upload/${asset}`,
        {
          method: "POST",
          body: formData,
        }
      );

      const raw = await response.text();
      let data = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = { message: raw };
      }

      if (!response.ok) {
        throw new Error(data?.message || `Upload failed (${response.status}).`);
      }

      const savedGeneral = data?.settings?.general || {};
      setGeneralSettings((current) => ({
        ...current,
        [asset]: savedGeneral[asset] || current[asset],
      }));
      setMessage(`${asset === "logo" ? "Logo" : "Favicon"} uploaded successfully.`);
    } catch (err) {
      setError(err.message || `Could not upload ${asset}.`);
    } finally {
      setUploadingAsset("");
    }
  };
  const loadPaymentDeliverySettings = useCallback(async () => {
    setLoadingPaymentDelivery(true);
    setError("");

    try {
      const data = await request("/storefront-settings");
      const settings = data?.settings?.paymentDelivery || {};

      setPaymentDeliverySettings({
        paymentMethods: Array.isArray(settings.paymentMethods)
          ? settings.paymentMethods
          : [],
        deliveryZones: Array.isArray(settings.deliveryZones)
          ? settings.deliveryZones
          : [],
        freeDeliveryThreshold: settings.freeDeliveryThreshold ?? 0,
        codFee: settings.codFee ?? 0,
        checkoutTitle: settings.checkoutTitle || "Payment & Delivery",
        checkoutTitleBn: settings.checkoutTitleBn || "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦“ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿",
        checkoutInstructions: settings.checkoutInstructions || "",
        checkoutInstructionsBn: settings.checkoutInstructionsBn || "",
      });
      setPaymentDeliverySettingsLoaded(true);
    } catch (err) {
      setError(err.message || "Could not load payment and delivery settings.");
    } finally {
      setLoadingPaymentDelivery(false);
    }
  }, [request]);

  const savePaymentDeliverySettings = async () => {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await request("/storefront-settings", {
        method: "PUT",
        body: JSON.stringify({
          paymentDelivery: paymentDeliverySettings,
        }),
      });

      setMessage("Payment and delivery settings saved successfully.");
      await loadPaymentDeliverySettings();
    } catch (err) {
      setError(err.message || "Could not save payment and delivery settings.");
    } finally {
      setSaving(false);
    }
  };

  const addPaymentMethod = (provider) => {
    const isBkash = provider === "bkash";

    const newMethod = {
      id: provider,
      name: isBkash ? "bKash" : "Nagad",
      nameBn: isBkash ? "à¦¬à¦¿à¦•à¦¾à¦¶" : "à¦¨à¦—à¦¦",
      description: isBkash
        ? "Pay using bKash."
        : "Pay using Nagad.",
      descriptionBn: isBkash
        ? "à¦¬à¦¿à¦•à¦¾à¦¶à§‡à¦° à¦®à¦¾à¦§à§à¦¯à¦®à§‡ à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦•à¦°à§à¦¨à¥¤"
        : "à¦¨à¦—à¦¦à§‡à¦° à¦®à¦¾à¦§à§à¦¯à¦®à§‡ à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦•à¦°à§à¦¨à¥¤",
      enabled: true,
      type: "manual",
      instructions: "Send the payment to the receiver number and enter your sender number and transaction ID at checkout.",
      instructionsBn: "à¦°à¦¿à¦¸à¦¿à¦­à¦¾à¦° à¦¨à¦®à§à¦¬à¦°à§‡ à¦Ÿà¦¾à¦•à¦¾ à¦ªà¦¾à¦ à¦¿à§Ÿà§‡ à¦šà§‡à¦•à¦†à¦‰à¦Ÿà§‡ à¦ªà§à¦°à§‡à¦°à¦•à§‡à¦° à¦¨à¦®à§à¦¬à¦° à¦“ Transaction ID à¦¦à¦¿à¦¨à¥¤",
      receiverNumber: "",
    };

    setPaymentDeliverySettings((current) => {
      if (current.paymentMethods.some((method) => method.id === provider)) {
        return current;
      }

      return {
        ...current,
        paymentMethods: [...current.paymentMethods, newMethod],
      };
    });
  };
  const updatePaymentMethod = (index, field, value) => {
    setPaymentDeliverySettings((current) => ({
      ...current,
      paymentMethods: current.paymentMethods.map((method, i) =>
        i === index ? { ...method, [field]: value } : method
      ),
    }));
  };

  const updateDeliveryZone = (index, field, value) => {
    setPaymentDeliverySettings((current) => ({
      ...current,
      deliveryZones: current.deliveryZones.map((zone, i) =>
        i === index ? { ...zone, [field]: value } : zone
      ),
    }));
  };
  const loadModeratorWork = useCallback(async (silent = false) => {
    if (!silent) setLoadingModeratorWork(true);

    try {
      const [settingsData, attendanceData, shiftData] = await Promise.all([
        request("/moderator-work-settings"),
        request("/moderator-attendance"),
        request("/moderator-work-settings/moderators"),
      ]);

      const nextModeratorList = Array.isArray(shiftData?.moderators)
        ? shiftData.moderators
        : [];

      setModeratorShiftList(nextModeratorList);
      saveAdminListCache("prebotix-admin-moderator-shifts-v1", nextModeratorList);

      if (nextModeratorList.length) {
        const selectedStillExists = nextModeratorList.some(
          (item) => String(item._id) === String(selectedModeratorShiftId)
        );

        if (!selectedModeratorShiftId || !selectedStillExists) {
          const firstModerator = nextModeratorList[0];
          setSelectedModeratorShiftId(String(firstModerator._id));
          setSelectedModeratorShift(getModeratorShiftForm(firstModerator));
        }
      } else {
        setSelectedModeratorShiftId("");
        setSelectedModeratorShift({ shiftStart: "", shiftEnd: "", weeklyOffDays: [], lateGraceMinutes: 0 });
      }

      if (settingsData?.settings) {
        setModeratorWorkSettings({
          scheduleEnabled: Boolean(settingsData.settings.scheduleEnabled),
          timezone: settingsData.settings.timezone || "Asia/Dhaka",
          transitionGapMinutes: Number(settingsData.settings.transitionGapMinutes || 0),
        });
      }

      const nextAttendance = Array.isArray(attendanceData?.attendance)
        ? attendanceData.attendance
        : [];
      setModeratorAttendance(nextAttendance);
      saveAdminListCache("prebotix-admin-moderator-attendance-v1", nextAttendance);
    } catch (err) {
      setError(err.message || "Could not load moderator work data.");
    } finally {
      if (!silent) setLoadingModeratorWork(false);
    }
  }, [request, selectedModeratorShiftId]);

  const deleteModeratorAttendance = async (attendanceId) => {
  if (!attendanceId || deletingAttendanceId || deletingAllAttendance) return;

  setDeletingAttendanceId(attendanceId);
  setError("");
  setMessage("");

  try {
    await request(`/moderator-attendance/${encodeURIComponent(attendanceId)}`, {
      method: "DELETE",
    });

    setModeratorAttendance((current) => {
      const updated = current.filter(
        (record) => String(record._id) !== String(attendanceId)
      );

      saveAdminListCache("prebotix-admin-moderator-attendance-v1", updated);
      return updated;
    });

    setMessage("Attendance record deleted successfully.");
  } catch (err) {
    setError(err.message || "Could not delete attendance record.");
  } finally {
    setDeletingAttendanceId("");
  }
};

  const deleteAllModeratorAttendance = async () => {
    if (!moderatorAttendance.length || deletingAllAttendance || deletingAttendanceId) return;
    const typed = window.prompt("Permanently delete all moderator attendance records? Type DELETE to confirm.");
    if (String(typed || "").trim() !== "DELETE") return;

    setDeletingAllAttendance(true);
    setError("");
    setMessage("");

    try {
      await request("/moderator-attendance", {
        method: "DELETE",
        body: JSON.stringify({ confirmation: "DELETE" }),
      });

      setModeratorAttendance([]);
      saveAdminListCache("prebotix-admin-moderator-attendance-v1", []);

      setMessage("All moderator attendance records deleted.");
    } catch (err) {
      setError(err.message || "Could not delete attendance records.");
    } finally {
      setDeletingAllAttendance(false);
    }
  };

  useEffect(() => {
    let refreshing = false;

    const loadActiveTab = async (silent = false) => {
      if (refreshing) return;

      const loadOnceTabs = [
        "moderatorPermissions",
        "moderatorApplications",
        "messages",
        "orders",
        "courier",
      ];

      const loadOnceKey =
        tab === "orders" || tab === "courier" ? "ordersAndCourier" : tab;
      const shouldLoadOnce = loadOnceTabs.includes(tab) && !silent;

      if (shouldLoadOnce && loadedAdminTabsRef.current.has(loadOnceKey)) {
        return;
      }

      if (shouldLoadOnce) {
        loadedAdminTabsRef.current.add(loadOnceKey);
      }

      refreshing = true;
      let succeeded = true;

      try {
        if (tab === "moderatorPermissions") {
          succeeded = await loadModeratorDashboardTabs();
        } else if (tab === "moderatorApplications") {
          succeeded = await loadModeratorApplications();
        } else if (tab === "moderatorWork") {
          await loadModeratorWork(silent);
        } else if (tab === "generalSettings") {
          await loadGeneralSettings();
        } else if (tab === "paymentDelivery") {
          await loadPaymentDeliverySettings();
        } else if (tab === "orders" || tab === "courier") {
          succeeded = await loadOrders({ silent });
        } else if (tab === "users") {
          await loadUsers({ silent });
        } else if (tab === "messages") {
          const results = await Promise.all([
            loadMessages({ silent }),
            loadStockNotifications({ silent }),
          ]);
          succeeded = results.every(Boolean);
        } else if (tab === "stock") {
          await loadStockCatalog({ silent });
        } else if (tab === "history") {
          await loadOrderHistory({ silent });
        }
      } finally {
        if (shouldLoadOnce && !succeeded) {
          loadedAdminTabsRef.current.delete(loadOnceKey);
        }

        refreshing = false;
      }
    };

    loadActiveTab(false);

    const shouldPoll = [
      "orders",
      "users",
      "moderatorWork",
      "stock",
      "history",
    ].includes(tab);

    const timer = shouldPoll
      ? window.setInterval(() => loadActiveTab(true), 15000)
      : null;

    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [
    tab,
    loadOrders,
    loadUsers,
    loadMessages,
    loadStockNotifications,
    loadStockCatalog,
    loadOrderHistory,
    loadPaymentDeliverySettings,
    loadModeratorApplications,
    loadModeratorDashboardTabs,
    loadModeratorWork,
  ]);

  const saveModeratorWorkSettings = async () => {
    setSavingModeratorWork(true);
    setError("");
    setMessage("");

    try {
      const data = await request("/moderator-work-settings", {
        method: "PUT",
        body: JSON.stringify({
          scheduleEnabled: moderatorWorkSettings.scheduleEnabled,
          timezone: moderatorWorkSettings.timezone,

          transitionGapMinutes: moderatorWorkSettings.transitionGapMinutes,
        }),
      });

      if (data?.settings) {
        setModeratorWorkSettings({
          scheduleEnabled: Boolean(data.settings.scheduleEnabled),
          timezone: data.settings.timezone || "Asia/Dhaka",
          transitionGapMinutes: Number(data.settings.transitionGapMinutes || 0),
        });
      }

      setMessage(data?.message || "Moderator work settings saved.");
    } catch (err) {
      setError(err.message || "Could not save moderator work settings.");
    } finally {
      setSavingModeratorWork(false);
    }
  };

  const saveModeratorPersonalShift = async () => {
    if (!selectedModeratorShiftId) {
      setError("Please select a moderator first.");
      return;
    }

    if (!selectedModeratorShift.shiftStart || !selectedModeratorShift.shiftEnd) {
      setError("Please enter both shift start and shift end times.");
      return;
    }

    setSavingModeratorPersonalShift(true);
    setError("");
    setMessage("");

    try {
      const data = await request(
        `/moderator-work-settings/${selectedModeratorShiftId}`,
        {
          method: "PUT",
          body: JSON.stringify(selectedModeratorShift),
        }
      );

      setModeratorShiftList((current) =>
        current.map((item) =>
          String(item._id) === String(selectedModeratorShiftId)
            ? {
                ...item,
                shiftSettings: data?.settings || selectedModeratorShift,
              }
            : item
        )
      );

      setMessage(data?.message || "Moderator shift saved successfully.");
    } catch (err) {
      setError(err.message || "Could not save moderator shift.");
    } finally {
      setSavingModeratorPersonalShift(false);
    }
  };

  const toggleModeratorOffDay = (day) => {
    setSelectedModeratorShift((current) => {
      const days = Array.isArray(current.weeklyOffDays) ? current.weeklyOffDays : [];
      return {
        ...current,
        weeklyOffDays: days.includes(day) ? days.filter((item) => item !== day) : [...days, day].sort((a, b) => a - b),
      };
    });
  };

  const scanOrderUnitBarcode = async (event, order) => {
    event?.preventDefault();
    const orderId = getId(order);
    const unitId = String(orderBarcodeValues[orderId] || "").trim();
    if (!orderId || !unitId || scanningBarcodeOrderId) return;

    setScanningBarcodeOrderId(orderId);
    setError("");
    setMessage("");
    try {
      const data = await request("/barcode/orders/scan", {
        method: "POST",
        body: JSON.stringify({ orderId, unitId }),
      });
      setOrderBarcodeValues((current) => ({ ...current, [orderId]: "" }));
      setMessage(data.message || "Reserved unit barcode verified.");
      await loadOrders();
    } catch (err) {
      setError(err.message || "Could not verify order barcode.");
    } finally {
      setScanningBarcodeOrderId("");
    }
  };

  const updateOrderStatus = async (order, status) => {
    const orderId = getId(order);

    if (!orderId) {
      setError("This order does not have a valid ID.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (status === "cancelled") {
        await request(`/orders/${orderId}/cancel`, {
          method: "PATCH",
          body: JSON.stringify({
            reason: "Cancelled by admin",
          }),
        });

        setMessage("Order cancelled successfully.");
      } else {
        await request(`/orders/${orderId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });

        setMessage("Order status updated successfully.");
      }

      await loadOrders();
    } catch (err) {
      setError(err.message || "Could not update order.");
    } finally {
      setSaving(false);
    }
  };

   
// DELETE ONE ORDER
const deleteOrder = async (order) => {
  const orderId = getId(order);

  if (!orderId || deletingOrderId || deletingAllOrders) return;

  setDeletingOrderId(orderId);
  setError("");
  setMessage("");

  try {
    await request(`/orders/${encodeURIComponent(orderId)}`, {
      method: "DELETE",
    });

    // Remove from dashboard immediately after successful deletion
    setOrders((prev) =>
      prev.filter(
        (item) => String(getId(item)) !== String(orderId)
      )
    );

    setMessage(
      t(
        "Order deleted successfully.",
        "à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤"
      )
    );
  } catch (err) {
    setError(
      err.message ||
        t(
          "Could not delete order.",
          "à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦›à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤"
        )
    );

    await loadOrders();
  } finally {
    setDeletingOrderId("");
  }
};

  // search active -> only the orders matching the search
  const deleteAllOrders = async () => {
    if (deletingAllOrders || deletingOrderId) return;

    const searching = Boolean(search.trim());
    const ids = filteredOrders.map(getId).filter(Boolean);

    if (searching && ids.length === 0) return;

    const scope = searching
      ? `${ids.length} matching`
      : orderFilter === "all"
        ? "ALL"
        : `ALL ${orderFilter.toUpperCase()}`;

    const typed = window.prompt(
      t(
        `You are about to permanently delete ${scope} order(s). Type DELETE to confirm.`,
        `à¦†à¦ªà¦¨à¦¿ ${scope} à¦…à¦°à§à¦¡à¦¾à¦° à¦¸à§à¦¥à¦¾à¦¯à¦¼à§€à¦­à¦¾à¦¬à§‡ à¦®à§à¦›à¦¤à§‡ à¦¯à¦¾à¦šà§à¦›à§‡à¦¨à¥¤ à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤ à¦•à¦°à¦¤à§‡ DELETE à¦²à¦¿à¦–à§à¦¨à¥¤`
      )
    );

    if (String(typed || "").trim() !== "DELETE") return;

    setDeletingAllOrders(true);
    setError("");
    setMessage("");

    try {
      if (searching) {
        for (let i = 0; i < ids.length; i += 200) {
          await request("/orders/bulk", {
            method: "DELETE",
            body: JSON.stringify({ ids: ids.slice(i, i + 200), confirmation: "DELETE" }),
          });
        }
      } else {
        const query = orderFilter === "all" ? "" : `?status=${encodeURIComponent(orderFilter)}`;
        await request(`/orders/all${query}`, {
          method: "DELETE",
          body: JSON.stringify({ confirmation: "DELETE" }),
        });
      }

      setMessage(t("Orders deleted. Stock restored.", "à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤ à¦¸à§à¦Ÿà¦• à¦«à§‡à¦°à¦¤ à¦à¦¸à§‡à¦›à§‡à¥¤"));
      await loadOrders();
    } catch (err) {
      setError(err.message || t("Could not delete orders.", "à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦›à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤"));
      await loadOrders();
    } finally {
      setDeletingAllOrders(false);
    }
  };


  const updateAdminPaymentStatus = async (order, paymentStatus) => {
    const orderId = getId(order);
    const paymentMethod = String(order?.paymentMethod || "").toLowerCase();
    const currentPaymentStatus = String(order?.paymentStatus || "unpaid").toLowerCase();

    if (!orderId) {
      setError("This order does not have a valid ID.");
      return;
    }

    const isCodCashReceipt =
      paymentMethod === "cod" &&
      paymentStatus === "paid" &&
      getOrderStatus(order) === "delivered" &&
      currentPaymentStatus !== "paid";

    const isManualPaymentVerification =
      ["bkash", "nagad"].includes(paymentMethod) &&
      currentPaymentStatus === "pending" &&
      ["paid", "failed"].includes(paymentStatus);

    if (!isCodCashReceipt && !isManualPaymentVerification) {
      setError(
        "COD can be marked paid only after delivery. bKash/Nagad must be pending for verification."
      );
      return;
    }

    let reason = "";

    if (paymentStatus === "failed") {
      const input = window.prompt(
        "Enter payment rejection reason (1\u2013500 characters):"
      );

      if (input === null) return;

      reason = input.trim();

      if (!reason || reason.length > 500) {
        setError("Rejection reason must be 1\u2013500 characters.");
        return;
      }
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await request(`/orders/${orderId}/payment`, {
        method: "PATCH",
        body: JSON.stringify({
          paymentStatus,
          ...(paymentStatus === "failed" ? { reason } : {}),
        }),
      });

      setMessage(
        isCodCashReceipt
          ? "COD cash receipt confirmed. Payment marked as paid."
          : paymentStatus === "paid"
            ? "Payment marked as paid after admin verification."
            : "Payment rejected successfully."
      );

      await loadOrders();
    } catch (err) {
      setError(err.message || "Could not update payment status.");
    } finally {
      setSaving(false);
    }
  };

  const updateUserRole = async (user, role) => {
    const userId = getId(user);

    if (!userId) {
      setError("This user does not have a valid ID.");
      return;
    }

    if (String(user?.role || "").toLowerCase() === "admin") {
      setError("Admin role cannot be changed here.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await request(`/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });

      setMessage("User role updated successfully.");
      await loadUsers();
    } catch (err) {
      setError(err.message || "Could not update user role.");
    } finally {
      setSaving(false);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const status = getOrderStatus(order);

    const matchesStatus =
      orderFilter === "all" || status === orderFilter;

    const query = search.trim().toLowerCase();

    const matchesSearch =
      !query ||
      String(getId(order) || "").toLowerCase().includes(query) ||
      getOrderCustomer(order).toLowerCase().includes(query) ||
      status.includes(query);

    return matchesStatus && matchesSearch;
  });

  const filteredMessages = messages.filter((item) =>
  isMessageInDateRange(
    item.createdAt,
    messageDateFilter,
    messageStartDate,
    messageEndDate
  )
);

  const pendingOrders = orders.filter(
    (order) => getOrderStatus(order) === "pending"
  ).length;

  const confirmedOrders = orders.filter((order) =>
    ["confirmed", "processing", "shipped", "delivered"].includes(
      getOrderStatus(order)
    )
  ).length;

  const courierOrders = orders.filter((order) =>
    ["confirmed", "processing", "shipped", "delivered"].includes(
      getOrderStatus(order)
    )
  );

  const visibleOrderHistory = orderHistory.filter((item) => {
    const query = historySearch.trim().toLowerCase();

    const matchesSearch = !query || [
      item.orderNumber,
      item.customerName,
      item.customerEmail,
      item.customerPhone,
    ].some((value) => String(value || "").toLowerCase().includes(query));

    if (!matchesSearch) return false;
    if (historyDateFilter === "all") return true;

    const completedAt = new Date(item.completedAt || item.createdAt);
    if (Number.isNaN(completedAt.getTime())) return false;

    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);

    if (historyDateFilter === "today") {
      return completedAt >= start && completedAt <= now;
    }

    const days = historyDateFilter === "7days" ? 7 : 30;
    start.setDate(start.getDate() - (days - 1));

    return completedAt >= start && completedAt <= now;
  });

  const navItems = [
    {
      id: "orders",
      label: "Order Management",
      labelBn: "à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦¯à¦¾à¦¨à§‡à¦œà¦®à§‡à¦¨à§à¦Ÿ",
      icon: "ðŸ“‹",
    },
    {
      id: "users",
      label: "Account Management",
      labelBn: "à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦®à§à¦¯à¦¾à¦¨à§‡à¦œà¦®à§‡à¦¨à§à¦Ÿ",
      icon: "ðŸ‘¥",
    },
    {
      id: "generalSettings",
      label: "General Settings",
      labelBn: "à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸",
      icon: "âš™ï¸",
    },
    {
      id: "moderatorApplications",
      label: "Moderator Applications",
      labelBn: "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦†à¦¬à§‡à¦¦à¦¨",
      icon: "ðŸ›¡ï¸",
    },
    {
      id: "moderatorWork",
      label: "Moderator Work",
      labelBn: "Moderator Shift & Attendance",
      icon: "ðŸ•’",
    },
    {
      id: "moderatorPermissions",
      label: "Moderator Dashboard Access",
      labelBn: "Moderator Dashboard Permissions",
      icon: "ðŸ”",
    },
    {
      id: "moderatorEarnings",
      label: "Moderator Earnings",
      labelBn: "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦†à§Ÿ",
      icon: "à§³",
    },
    {
      id: "stock",
      label: "Product Stock",
      labelBn: "à¦ªà¦£à§à¦¯à§‡à¦° à¦¸à§à¦Ÿà¦•",
      icon: "ðŸ§°",
    },
    {
      id: "supplyStock",
      label: "Supply Stock",
      labelBn: "à¦¸à¦¾à¦ªà§à¦²à¦¾à¦‡ à¦¸à§à¦Ÿà¦•",
      icon: "ðŸ“¦",
    },
    {
      id: "messages",
      label: "Customer Messages",
      labelBn: "à¦—à§à¦°à¦¾à¦¹à¦•à§‡à¦° à¦®à§‡à¦¸à§‡à¦œ",
      icon: "ðŸ’¬",
    },
    {
      id: "paymentDelivery",
      label: "Payment & Delivery Settings",
      labelBn: "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦“ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸",
      icon: "ðŸ’³",
    },
    {
      id: "courier",
      label: "Courier Orders",
      labelBn: "à¦•à§à¦°à¦¿à§Ÿà¦¾à¦° à¦…à¦°à§à¦¡à¦¾à¦°",
      icon: "ðŸšš",
    },
    { id: "supply", label: "Supply", labelBn: "à¦¸à¦¾à¦ªà§à¦²à¦¾à¦‡", icon: "ðŸ“¦" },
    {
      id: "history",
      label: "Order History",
      labelBn: "à¦…à¦°à§à¦¡à¦¾à¦° à¦¹à¦¿à¦¸à§à¦Ÿà§‹à¦°à¦¿",
      icon: "ðŸ—‚ï¸",
    },
  ];

  
const pageTitle =
  tab === "users"
    ? t("Account Management", "à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦®à§à¦¯à¦¾à¦¨à§‡à¦œà¦®à§‡à¦¨à§à¦Ÿ")
    : tab === "moderatorApplications"
      ? t("Moderator Applications", "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦†à¦¬à§‡à¦¦à¦¨")
      : tab === "moderatorWork"
        ? t("Moderator Work & Attendance", "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦¶à¦¿à¦«à¦Ÿ à¦“ à¦‰à¦ªà¦¸à§à¦¥à¦¿à¦¤à¦¿")
        : tab === "moderatorPermissions"
        ? t("Moderator Dashboard Access", "Moderator Dashboard Permissions")
        : tab === "moderatorEarnings"
        ? t("Moderator Earnings", "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦†à§Ÿ")
        : tab === "stock"
        ? t("Product Stock Catalog", "à¦ªà¦£à§à¦¯à§‡à¦° à¦¸à§à¦Ÿà¦• à¦•à§à¦¯à¦¾à¦Ÿà¦¾à¦²à¦—")
        : tab === "supplyStock"
        ? t("Supply Stock", "à¦¸à¦¾à¦ªà§à¦²à¦¾à¦‡ à¦¸à§à¦Ÿà¦•")
        : tab === "messages"
        ? t("Customer Messages", "à¦—à§à¦°à¦¾à¦¹à¦•à§‡à¦° à¦®à§‡à¦¸à§‡à¦œ")
        : tab === "paymentDelivery"
          ? t("Payment & Delivery Settings", "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦“ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸")
          : tab === "courier"
            ? t("Courier Orders", "à¦•à§à¦°à¦¿à§Ÿà¦¾à¦° à¦…à¦°à§à¦¡à¦¾à¦°")
            : tab === "supply"
            ? t("Supply", "à¦¸à¦¾à¦ªà§à¦²à¦¾à¦‡")
            : tab === "history"
              ? t("Order History", "à¦…à¦°à§à¦¡à¦¾à¦° à¦¹à¦¿à¦¸à§à¦Ÿà§‹à¦°à¦¿")
              : t("Order Management", "à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦¯à¦¾à¦¨à§‡à¦œà¦®à§‡à¦¨à§à¦Ÿ");


  return (
    <DashboardLayout
      role="admin"
      websiteName={generalSettings.websiteName || initialWebsiteName || "PreBotix"}
      title={pageTitle}
      subtitle={t(
        "Manage orders and user accounts",
        "à¦…à¦°à§à¦¡à¦¾à¦° à¦“ à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦•à¦¾à¦°à§€ à¦…à§à¦¯à¦¾à¦•à¦¾à¦‰à¦¨à§à¦Ÿ à¦ªà¦°à¦¿à¦šà¦¾à¦²à¦¨à¦¾ à¦•à¦°à§à¦¨"
      )}
      activeTab={tab}
      onTabChange={(nextTab) => {
        setVisitedTabs((previous) => {
          if (previous.has(nextTab)) return previous;
          const next = new Set(previous);
          next.add(nextTab);
          return next;
        });
        setTab(nextTab);
        setError("");
        setMessage("");
      }}
      navItems={navItems}
      lang={lang}
      setLang={setLang}
      mobileOpen={mobileOpen}
      setMobileOpen={setMobileOpen}
      onLogout={handleLogout}
      topbarContent={
        <span
          style={{
            color: "#6b7280",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          ADMIN
        </span>
      }
    >
      <div style={{ display: "grid", gap: 22 }}>
        {error && (
          <div
            role="alert"
            style={{
              padding: 13,
              borderRadius: 9,
              background: "#fef2f2",
              color: "#b91c1c",
              border: "1px solid #fecaca",
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              padding: 13,
              borderRadius: 9,
              background: "#ecfdf5",
              color: "#047857",
              border: "1px solid #a7f3d0",
            }}
          >
            {message}
          </div>
        )}


        {tab === "generalSettings" && (
          <section style={cardStyle}>
            <SectionTitle>
              {t("General Website Settings", "à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸")}
            </SectionTitle>

            {loadingGeneralSettings && !generalSettingsLoaded ? (
              <EmptyState>{t("Loading settings...", "à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}</EmptyState>
            ) : (
              <div style={{ display: "grid", gap: 20 }}>
                <label style={{ display: "grid", gap: 7, fontSize: 13, fontWeight: 600 }}>
                  {t("Website Name", "à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦¨à¦¾à¦®")}
                  <input
                    style={inputStyle}
                    maxLength={100}
                    value={generalSettings.websiteName}
                    onChange={(e) => setGeneralSettings((current) => ({
                      ...current,
                      websiteName: e.target.value,
                    }))}
                    placeholder="PreBotix"
                  />
                </label>

                <label style={{ display: "grid", gap: 7, fontSize: 13, fontWeight: 600 }}>
                  {t("Site Description", "à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦¬à¦¿à¦¬à¦°à¦£")}
                  <textarea
                    style={{ ...inputStyle, minHeight: 100, resize: "vertical" }}
                    maxLength={500}
                    value={generalSettings.siteDescription}
                    onChange={(e) => setGeneralSettings((current) => ({
                      ...current,
                      siteDescription: e.target.value,
                    }))}
                    placeholder={t("Describe your website...", "à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦¸à¦®à§à¦ªà¦°à§à¦•à§‡ à¦²à¦¿à¦–à§à¦¨...")}
                  />
                  <span style={{ color: "#6b7280", fontWeight: 400 }}>
                    {generalSettings.siteDescription.length}/500
                  </span>
                </label>

                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))",
                  gap: 18,
                }}>
                  {[
                    { key: "logo", label: t("Website Logo", "à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦²à§‹à¦—à§‹") },
                    { key: "favicon", label: t("Website Favicon", "à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦«à§‡à¦­à¦¿à¦•à¦¨") },
                  ].map((asset) => (
                    <div key={asset.key} style={{
                      border: "1px solid #e5e7eb",
                      borderRadius: 12,
                      padding: 16,
                      display: "grid",
                      gap: 12,
                      alignContent: "start",
                    }}>
                      <strong style={{ fontSize: 14 }}>{asset.label}</strong>

                      <div style={{
                        minHeight: 100,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "#f9fafb",
                        borderRadius: 8,
                        padding: 12,
                      }}>
                        {generalSettings[asset.key] ? (
                          <img
                            src={`${API}${generalSettings[asset.key]}`}
                            alt={asset.label}
                            style={{
                              maxWidth: asset.key === "logo" ? "100%" : 64,
                              maxHeight: 90,
                              objectFit: "contain",
                            }}
                          />
                        ) : (
                          <span style={{ color: "#9ca3af", fontSize: 13 }}>
                            {t("No image uploaded", "à¦•à§‹à¦¨à§‹ à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡ à¦•à¦°à¦¾ à¦¹à§Ÿà¦¨à¦¿")}
                          </span>
                        )}
                      </div>

                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        disabled={uploadingAsset !== ""}
                        onChange={(e) => {
                          const selectedFile = e.target.files?.[0];
                          if (selectedFile) {
                            if (selectedFile.size > 5 * 1024 * 1024) {
                              setError("Image must be 5 MB or smaller.");
                              e.target.value = "";
                              return;
                            }
                            uploadGeneralAsset(asset.key, selectedFile);
                          }
                          e.target.value = "";
                        }}
                      />

                      {uploadingAsset === asset.key && (
                        <span style={{ fontSize: 12, color: "#2563eb" }}>
                          {t("Uploading...", "à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <button
                    type="button"
                    style={{
                      ...primaryButtonStyle,
                      opacity: savingGeneralSettings ? 0.7 : 1,
                    }}
                    disabled={savingGeneralSettings || uploadingAsset !== ""}
                    onClick={saveGeneralSettings}
                  >
                    {savingGeneralSettings
                      ? t("Saving...", "à¦¸à§‡à¦­ à¦¹à¦šà§à¦›à§‡...")
                      : t("Save General Settings", "à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ à¦¸à§‡à¦­ à¦•à¦°à§à¦¨")}
                  </button>
                </div>

                    <div style={{
                      borderTop: "1px solid #e5e7eb",
                      paddingTop: 20,
                      display: "grid",
                      gap: 16,
                    }}>
                      <CourierProviderSettings request={request} />
                      <h3>{t("Announcement Settings", "à¦˜à§‹à¦·à¦£à¦¾ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸")}</h3>

                      {[
                        {
                          title: "Announcement 1",
                          fields: [
                            ["announcement", "English Text"],
                            ["announcementBn", "Bangla Text"],
                          ],
                        },
                        {
                          title: "Announcement 2",
                          fields: [
                            ["announcement1", "English Text"],
                            ["announcement1Bn", "Bangla Text"],
                          ],
                        },
                      ].map((group) => (
                        <div key={group.title} style={{
                          border: "1px solid #e5e7eb",
                          borderRadius: 10,
                          padding: 15,
                          display: "grid",
                          gap: 12,
                        }}>
                          <strong>{group.title}</strong>

                          {group.fields.map(([field, label]) => (
                            <label key={field} style={{
                              display: "grid",
                              gap: 6,
                              fontSize: 13,
                              fontWeight: 600,
                            }}>
                              {label}

                              <textarea
                                style={{ ...inputStyle, minHeight: 85, resize: "vertical" }}
                                value={announcementSettings[field]}
                                onChange={(e) => setAnnouncementSettings((current) => ({
                                  ...current,
                                  [field]: e.target.value,
                                }))}
                              />
                            </label>
                          ))}
                        </div>
                      ))}

                      <button
                        type="button"
                        style={primaryButtonStyle}
                        disabled={savingAnnouncements}
                        onClick={saveAnnouncementSettings}
                      >
                        {savingAnnouncements ? "Saving..." : "Save Announcements"}
                      </button>
                    </div> 
              </div>
            )}
          </section>
        )}
        {tab === "paymentDelivery" && (
          <section style={cardStyle}>
            <SectionTitle>
              {t("Payment & Delivery Settings", "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦“ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸")}
            </SectionTitle>

            {loadingPaymentDelivery && !paymentDeliverySettingsLoaded ? (
              <EmptyState>{t("Loading settings...", "à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}</EmptyState>
            ) : (
              <>
                <h3>{t("Checkout information", "à¦šà§‡à¦•à¦†à¦‰à¦Ÿ à¦¤à¦¥à§à¦¯")}</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14 }}>
                  {[
                    ["checkoutTitle", "Checkout title"],
                    ["checkoutTitleBn", "Checkout title (Bangla)"],
                    ["checkoutInstructions", "Checkout instructions"],
                    ["checkoutInstructionsBn", "Checkout instructions (Bangla)"],
                  ].map(([field, label]) => (
                    <label key={field} style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                      {label}
                      <textarea
                        style={{ ...inputStyle, minHeight: field.toLowerCase().includes("instructions") ? 80 : 42 }}
                        value={paymentDeliverySettings[field] || ""}
                        onChange={(e) => setPaymentDeliverySettings((current) => ({
                          ...current,
                          [field]: e.target.value,
                        }))}
                      />
                    </label>
                  ))}
                  <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                    {t("Free delivery threshold (à§³)", "à¦«à§à¦°à¦¿ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦¸à§€à¦®à¦¾ (à§³)")}
                    <input type="number" min="0" style={inputStyle}
                      value={paymentDeliverySettings.freeDeliveryThreshold}
                      onChange={(e) => setPaymentDeliverySettings((current) => ({
                        ...current, freeDeliveryThreshold: e.target.value,
                      }))} />
                  </label>
                  <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                    {t("COD fee (à§³)", "à¦•à§à¦¯à¦¾à¦¶ à¦…à¦¨ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦«à¦¿ (à§³)")}
                    <input type="number" min="0" style={inputStyle}
                      value={paymentDeliverySettings.codFee}
                      onChange={(e) => setPaymentDeliverySettings((current) => ({
                        ...current, codFee: e.target.value,
                      }))} />
                  </label>
                </div>

                <h3 style={{ marginTop: 28 }}>{t("Payment methods", "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦ªà¦¦à§à¦§à¦¤à¦¿")}</h3>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                  {!paymentDeliverySettings.paymentMethods.some((method) => method.id === "bkash") && (
                    <button type="button" style={primaryButtonStyle}
                      onClick={() => addPaymentMethod("bkash")}>
                      + Add bKash
                    </button>
                  )}
                  {!paymentDeliverySettings.paymentMethods.some((method) => method.id === "nagad") && (
                    <button type="button" style={primaryButtonStyle}
                      onClick={() => addPaymentMethod("nagad")}>
                      + Add Nagad
                    </button>
                  )}
                </div>
                {paymentDeliverySettings.paymentMethods.length === 0 ? (
                  <EmptyState>
                    {t("No payment methods are configured in the backend yet.", "Backend-à¦ à¦•à§‹à¦¨à§‹ à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦ªà¦¦à§à¦§à¦¤à¦¿ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤")}
                  </EmptyState>
                ) : paymentDeliverySettings.paymentMethods.map((method, index) => (
                  <div key={method.id} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14, marginBottom: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                      <strong>{method.name}</strong>
                      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                        <input type="checkbox" checked={Boolean(method.enabled)}
                          onChange={(e) => updatePaymentMethod(index, "enabled", e.target.checked)} />
                        {t("Enabled", "à¦¸à¦•à§à¦°à¦¿à§Ÿ")}
                      </label>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginTop: 12 }}>
                      <label style={{ display: "grid", gap: 5, fontSize: 13 }}>
                        {t("Display name", "à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¨à¦¾à¦®")}
                        <input style={inputStyle} value={method.name || ""}
                          onChange={(e) => updatePaymentMethod(index, "name", e.target.value)} />
                      </label>
                      <label style={{ display: "grid", gap: 5, fontSize: 13 }}>
                        {t("Bangla name", "à¦¬à¦¾à¦‚à¦²à¦¾ à¦¨à¦¾à¦®")}
                        <input style={inputStyle} value={method.nameBn || ""}
                          onChange={(e) => updatePaymentMethod(index, "nameBn", e.target.value)} />
                      </label>
                      {(method.type === "manual" || ["bkash", "nagad"].includes(method.id.toLowerCase())) && (
                        <label style={{ display: "grid", gap: 5, fontSize: 13 }}>
                          {t("Receiver number", "à¦°à¦¿à¦¸à¦¿à¦­à¦¾à¦° à¦¨à¦®à§à¦¬à¦°")}
                          <input style={inputStyle} value={method.receiverNumber || ""}
                            onChange={(e) => updatePaymentMethod(index, "receiverNumber", e.target.value)}
                            placeholder="01XXXXXXXXX" />
                        </label>
                      )}
                      <label style={{ display: "grid", gap: 5, fontSize: 13 }}>
                        {t("Payment instructions", "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾")}
                        <textarea style={inputStyle} value={method.instructions || ""}
                          onChange={(e) => updatePaymentMethod(index, "instructions", e.target.value)} />
                      </label>
                    </div>
                  </div>
                ))}

                <h3 style={{ marginTop: 28 }}>{t("Delivery zones", "à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦à¦²à¦¾à¦•à¦¾")}</h3>
                {paymentDeliverySettings.deliveryZones.length === 0 ? (
                  <EmptyState>{t("No delivery zones are configured.", "à¦•à§‹à¦¨à§‹ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦à¦²à¦¾à¦•à¦¾ à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¨à§‡à¦‡à¥¤")}</EmptyState>
                ) : paymentDeliverySettings.deliveryZones.map((zone, index) => (
                  <div key={zone.id} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, alignItems: "end", border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, marginBottom: 10 }}>
                    <label style={{ display: "grid", gap: 5, fontSize: 13 }}>
                      {t("Zone name", "à¦à¦²à¦¾à¦•à¦¾à¦° à¦¨à¦¾à¦®")}
                      <input style={inputStyle} value={zone.name || ""}
                        onChange={(e) => updateDeliveryZone(index, "name", e.target.value)} />
                    </label>
                    <label style={{ display: "grid", gap: 5, fontSize: 13 }}>
                      {t("Bangla name", "à¦¬à¦¾à¦‚à¦²à¦¾ à¦¨à¦¾à¦®")}
                      <input style={inputStyle} value={zone.nameBn || ""}
                        onChange={(e) => updateDeliveryZone(index, "nameBn", e.target.value)} />
                    </label>
                    <label style={{ display: "grid", gap: 5, fontSize: 13 }}>
                      {t("Delivery fee (à§³)", "à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦«à¦¿ (à§³)")}
                      <input type="number" min="0" style={inputStyle} value={zone.fee ?? 0}
                        onChange={(e) => updateDeliveryZone(index, "fee", e.target.value)} />
                    </label>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, minHeight: 42 }}>
                      <input type="checkbox" checked={Boolean(zone.enabled)}
                        onChange={(e) => updateDeliveryZone(index, "enabled", e.target.checked)} />
                      {t("Enabled", "à¦¸à¦•à§à¦°à¦¿à§Ÿ")}
                    </label>
                  </div>
                ))}

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 22 }}>
                  <button type="button" style={primaryButtonStyle} disabled={saving}
                    onClick={savePaymentDeliverySettings}>
                    {saving ? t("Saving...", "à¦¸à§‡à¦­ à¦¹à¦šà§à¦›à§‡...") : t("Save payment & delivery settings", "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦“ à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ à¦¸à§‡à¦­ à¦•à¦°à§à¦¨")}
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {tab === "stock" && (
          <section style={cardStyle}>
            <SectionTitle
              right={
                <button type="button" style={buttonStyle} onClick={loadStockCatalog} disabled={loadingStock}>
                  {loadingStock ? t("Loading...", "à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...") : t("Refresh", "à¦°à¦¿à¦«à§à¦°à§‡à¦¶")}
                </button>
              }
            >
              {t("Product Stock Catalog", "à¦ªà¦£à§à¦¯à§‡à¦° à¦¸à§à¦Ÿà¦• à¦•à§à¦¯à¦¾à¦Ÿà¦¾à¦²à¦—")}
            </SectionTitle>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, marginBottom: 18 }}>
              <div style={{ ...cardStyle, padding: 14 }}>
                <small style={{ color: "#64748b" }}>{t("Total products", "à¦®à§‹à¦Ÿ à¦ªà¦£à§à¦¯")}</small>
                <div style={{ fontSize: 25, fontWeight: 800 }}>{stockProducts.length}</div>
              </div>
              <div style={{ ...cardStyle, padding: 14 }}>
                <small style={{ color: "#059669" }}>{t("In stock", "à¦¸à§à¦Ÿà¦•à§‡ à¦†à¦›à§‡")}</small>
                <div style={{ fontSize: 25, fontWeight: 800 }}>{stockProducts.filter((p) => Number(p.stock) > 0).length}</div>
              </div>
              <div style={{ ...cardStyle, padding: 14 }}>
                <small style={{ color: "#dc2626" }}>{t("Out of stock", "à¦¸à§à¦Ÿà¦• à¦¶à§‡à¦·")}</small>
                <div style={{ fontSize: 25, fontWeight: 800 }}>{stockProducts.filter((p) => Number(p.stock) <= 0).length}</div>
              </div>
              <div style={{ ...cardStyle, padding: 14 }}>
                <small style={{ color: "#2563eb" }}>{t("Pending notify requests", "à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦£ à¦¨à§‹à¦Ÿà¦¿à¦«à¦¿à¦•à§‡à¦¶à¦¨")}</small>
                <div style={{ fontSize: 25, fontWeight: 800 }}>{stockNotifications.filter((n) => n.status === "pending").length}</div>
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <input
                type="search"
                value={stockSearch}
                onChange={(event) => setStockSearch(event.target.value)}
                placeholder={t("Search product by name, ID or category...", "à¦¨à¦¾à¦®, ID à¦…à¦¥à¦¬à¦¾ à¦•à§à¦¯à¦¾à¦Ÿà¦¾à¦—à¦°à¦¿ à¦¦à¦¿à§Ÿà§‡ à¦ªà¦£à§à¦¯ à¦–à§à¦à¦œà§à¦¨...")}
                aria-label={t("Search products", "à¦ªà¦£à§à¦¯ à¦–à§à¦à¦œà§à¦¨")}
                style={{
                  width: "100%",
                  maxWidth: 460,
                  boxSizing: "border-box",
                  padding: "12px 14px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 9,
                  fontSize: 14,
                  outline: "none",
                  background: "#fff",
                }}
              />
            </div>
            {loadingStock && stockProducts.length === 0 ? (
              <EmptyState>{t("Loading product catalog...", "à¦ªà¦£à§à¦¯à§‡à¦° à¦¤à¦¾à¦²à¦¿à¦•à¦¾ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}</EmptyState>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 850 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                      {["ID", t("Product", "à¦ªà¦£à§à¦¯"), t("Category", "à¦•à§à¦¯à¦¾à¦Ÿà¦¾à¦—à¦°à¦¿"), t("Stock quantity", "à¦¸à§à¦Ÿà¦• à¦ªà¦°à¦¿à¦®à¦¾à¦£"), t("Status", "à¦…à¦¬à¦¸à§à¦¥à¦¾"), t("Visibility", "à¦¦à§ƒà¦¶à§à¦¯à¦®à¦¾à¦¨à¦¤à¦¾"), t("Action", "à¦…à§à¦¯à¦¾à¦•à¦¶à¦¨"), t("Barcode", "Barcode")].map((heading) => (
                        <th key={heading} style={{ padding: 11, borderBottom: "1px solid #e5e7eb", fontSize: 12 }}>{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stockProducts.filter((product) => {
                      const query = stockSearch.trim().toLowerCase();
                      return !query || [
                        product.serialNumber,
                        product.serialNumber,
                        product.id,
                        product.title,
                        product.category,
                      ].some((value) =>
                        String(value ?? "").toLowerCase().includes(query)
                      );
                    }).map((product) => {
                      const available = Number(product.stock) > 0;
                      return (
                        <tr key={product._id || product.id}>
                          <td style={{ padding: 11, borderBottom: "1px solid #f1f5f9" }}>{product.serialNumber ?? product.id}</td>
                          <td style={{ padding: 11, borderBottom: "1px solid #f1f5f9", fontWeight: 650 }}>{product.title}</td>
                          <td style={{ padding: 11, borderBottom: "1px solid #f1f5f9" }}>{product.category}</td>
                          <td style={{ padding: 11, borderBottom: "1px solid #f1f5f9", fontWeight: 750 }}>
                            {stockEditId === String(product.id) ? (
                              <input
                                type="number"
                                min="0"
                                step="1"
                                autoFocus
                                value={stockEditValue}
                                disabled={stockSavingId === String(product.id)}
                                onChange={(event) => setStockEditValue(event.target.value)}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter") {
                                    event.preventDefault();
                                    saveStockQuantity(product);
                                  }
                                  if (event.key === "Escape" && stockSavingId !== String(product.id)) {
                                    setStockEditId(null);
                                    setStockEditValue("");
                                  }
                                }}                                onBlur={() => {
                                  if (stockSavingId !== String(product.id)) {
                                    setStockEditId(null);
                                    setStockEditValue("");
                                  }
                                }}
                                style={{
                                  width: 95,
                                  boxSizing: "border-box",
                                  padding: "8px 10px",
                                  border: "1px solid #2563eb",
                                  borderRadius: 7,
                                  fontSize: 14,
                                  transition: "width 180ms ease",
                                }}
                              />
                            ) : (
                              <button
                                type="button"
                                title={t("Click to edit quantity", "à¦ªà¦°à¦¿à¦®à¦¾à¦£ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à¦¤à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨")}
                                disabled={stockSavingId === String(product.id)}
                                onClick={() => {
                                  setStockEditId(String(product.id));
                                  setStockEditValue(String(Number(product.stock || 0)));
                                }}
                                style={{
                                  border: "1px solid #cbd5e1",
                                  background: "transparent",
                                  borderRadius: 7,
                                  padding: "6px 12px",
                                  fontWeight: 750,
                                  cursor: "pointer",
                                }}
                              >
                                {Number(product.stock || 0)}
                              </button>
                            )}
                          </td>
                          <td style={{ padding: 11, borderBottom: "1px solid #f1f5f9" }}>
                            <button
                              type="button"
                              disabled={stockSavingId === String(product.id)}
                              onClick={() => toggleStockAvailability(product)}
                              title={t("Click to toggle stock availability", "à¦¸à§à¦Ÿà¦•à§‡à¦° à¦…à¦¬à¦¸à§à¦¥à¦¾ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à¦¤à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨")}
                              style={{
                                border: "none",
                                background: "transparent",
                                padding: 0,
                                color: available ? "#059669" : "#dc2626",
                                fontWeight: 700,
                                cursor: stockSavingId === String(product.id) ? "wait" : "pointer",
                              }}
                            >
                              {stockSavingId === String(product.id)
                                ? t("Saving...", "à¦¸à§‡à¦­ à¦¹à¦šà§à¦›à§‡...")
                                : available
                                  ? t("In Stock", "à¦¸à§à¦Ÿà¦•à§‡ à¦†à¦›à§‡")
                                  : t("Out of Stock", "à¦¸à§à¦Ÿà¦• à¦¶à§‡à¦·")}
                            </button>
                          </td>
                          <td style={{ padding: 11, borderBottom: "1px solid #f1f5f9" }}>
                            <span style={{
                              display: "inline-block",
                              padding: "5px 9px",
                              borderRadius: 20,
                              fontSize: 12,
                              fontWeight: 750,
                              color: product.active === false ? "#dc2626" : "#059669",
                              background: product.active === false ? "#fef2f2" : "#ecfdf5",
                            }}>
                              {product.active === false
                                ? t("Hidden", "à¦²à§à¦•à¦¾à¦¨à§‹")
                                : t("Visible", "à¦¦à§ƒà¦¶à§à¦¯à¦®à¦¾à¦¨")}
                            </span>
                          </td>
                          <td style={{ padding: 11, borderBottom: "1px solid #f1f5f9" }}>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                              <button
                                type="button"
                                disabled={visibilitySavingId === String(product._id || product.id)}
                                onClick={() => toggleProductVisibility(product)}
                                style={product.active === false ? primaryButtonStyle : dangerButtonStyle}
                              >
                                {visibilitySavingId === String(product._id || product.id)
                                  ? t("Saving...", "à¦¸à§‡à¦­ à¦¹à¦šà§à¦›à§‡...")
                                  : product.active === false
                                    ? t("Unhide", "à¦†à¦¬à¦¾à¦° à¦¦à§‡à¦–à¦¾à¦¨")
                                    : t("Hide", "à¦²à§à¦•à¦¾à¦¨")}
                              </button>
                              <button type="button" style={buttonStyle} onClick={() => navigate("/", { state: { focusProductId: product.id } })}>
                                {t("View product", "à¦ªà¦£à§à¦¯ à¦¦à§‡à¦–à§à¦¨")}
                              </button>
                            </div>
                          </td>
                          <td style={{ padding: 8, borderBottom: "1px solid #f1f5f9", textAlign: "center" }}>
                            <button
                              type="button"
                              title={product.moveDrop || String(product.source || "").toLowerCase() === "movedrop"
                                ? t("Supplier products do not use own warehouse barcodes", "Supplier Product-এর নিজস্ব Warehouse Barcode নেই")
                                : t("Open barcode inventory", "Barcode Inventory খুলুন")}
                              aria-label={t(`Open barcode inventory for ${product.title}`, `${product.title} Barcode Inventory খুলুন`)}
                              disabled={Boolean(product.moveDrop) || String(product.source || "").toLowerCase() === "movedrop"}
                              onClick={() => {
                                setBarcodeManagerProductId(String(product.id));
                                setBarcodeManagerOpenVersion((version) => version + 1);
                              }}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: 38,
                                height: 36,
                                border: "1px solid #bfdbfe",
                                borderRadius: 8,
                                background: "#eff6ff",
                                color: "#1d4ed8",
                                cursor: product.moveDrop || String(product.source || "").toLowerCase() === "movedrop" ? "not-allowed" : "pointer",
                                opacity: product.moveDrop || String(product.source || "").toLowerCase() === "movedrop" ? 0.4 : 1,
                              }}
                            >
                              <svg width="22" height="20" viewBox="0 0 22 20" aria-hidden="true">
                                <rect x="1" y="2" width="2" height="16" fill="currentColor" />
                                <rect x="5" y="2" width="1" height="16" fill="currentColor" />
                                <rect x="8" y="2" width="3" height="16" fill="currentColor" />
                                <rect x="13" y="2" width="1" height="16" fill="currentColor" />
                                <rect x="16" y="2" width="2" height="16" fill="currentColor" />
                                <rect x="20" y="2" width="1" height="16" fill="currentColor" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {!stockProducts.some((product) => {
                      const query = stockSearch.trim().toLowerCase();
                      return !query || [product.id, product.title, product.category].some((value) => String(value ?? "").toLowerCase().includes(query));
                    }) && (
                      <tr><td colSpan={8} style={{ padding: 18, textAlign: "center", color: "#64748b" }}>{t("No products found.", "à¦•à§‹à¦¨à§‹ à¦ªà¦£à§à¦¯ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤")}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {barcodeManagerProductId && (
              <AdminBarcodeManager
                key={`${barcodeManagerProductId}-${barcodeManagerOpenVersion}`}
                products={stockProducts}
                request={request}
                lang={lang}
                initialProductId={barcodeManagerProductId}
                onClose={() => setBarcodeManagerProductId("")}
              />
            )}

            <div style={{ marginTop: 26 }}>
              <SectionTitle
                right={
                  <button
                    type="button"
                    style={dangerButtonStyle}
                    disabled={
                      !stockNotifications.length ||
                      deletingAllStockNotifications ||
                      Boolean(deletingStockNotificationId)
                    }
                    onClick={deleteAllStockNotifications}
                  >
                    {deletingAllStockNotifications
                      ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                      : t("Delete All", "à¦¸à¦¬ à¦®à§à¦›à§à¦¨")}
                  </button>
                }
              >
                {t("Notify Me Requests", "Notify Me à¦…à¦¨à§à¦°à§‹à¦§")}
              </SectionTitle>

              {stockNotifications.length ? (
                <div style={{ display: "grid", gap: 9 }}>
                  {stockNotifications.map((item) => (
                    <div
                      key={item._id}
                      style={{
                        border: "1px solid #e5e7eb",
                        borderRadius: 10,
                        padding: 12,
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
                        gap: 8,
                        alignItems: "center",
                      }}
                    >
                      <strong>{item.productTitle}</strong>

                      <span style={{ fontSize: 13 }}>
                        {item.customerName || "Customer"} Â· {item.email}
                      </span>

                      <span style={{ fontSize: 12, color: "#64748b" }}>
                        {new Date(item.createdAt).toLocaleString()}
                      </span>

                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: item.status === "notified" ? "#059669" : "#d97706",
                        }}
                      >
                        {item.status === "notified"
                          ? t("Email sent", "à¦‡à¦®à§‡à¦‡à¦² à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¹à§Ÿà§‡à¦›à§‡")
                          : t("Pending", "à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦£")}
                      </span>

                      <button
                        type="button"
                        style={dangerButtonStyle}
                        disabled={
                          deletingAllStockNotifications ||
                          Boolean(deletingStockNotificationId)
                        }
                        onClick={() => deleteStockNotification(item)}
                      >
                        {deletingStockNotificationId === String(item._id)
                          ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                          : t("Delete", "à¦®à§à¦›à§à¦¨")}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState>
                  {t("No stock notification requests yet.", "à¦à¦–à¦¨à§‹ à¦•à§‹à¦¨à§‹ Notify Me à¦…à¦¨à§à¦°à§‹à¦§ à¦¨à§‡à¦‡à¥¤")}
                </EmptyState>
              )}
            </div>
          </section>
        )}

        {tab === "orders" && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 16,
              }}
            >
              <div style={cardStyle}>
                <div style={{ color: "#6b7280", fontSize: 13 }}>
                  {t("Total Orders", "à¦®à§‹à¦Ÿ à¦…à¦°à§à¦¡à¦¾à¦°")}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 9 }}>
                  {orders.length}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ color: "#6b7280", fontSize: 13 }}>
                  {t("Pending Orders", "à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦£ à¦…à¦°à§à¦¡à¦¾à¦°")}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 9 }}>
                  {pendingOrders}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ color: "#6b7280", fontSize: 13 }}>
                  {t("Confirmed / In Progress", "à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤ / à¦šà¦²à¦®à¦¾à¦¨")}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 9 }}>
                  {confirmedOrders}
                </div>
              </div>
            </div>

            <section style={cardStyle}>
              <SectionTitle
                right={
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    

                    <button
                      type="button"
                      style={buttonStyle}
                      disabled={loadingOrders}
                      onClick={loadOrders}
                    >
                      {loadingOrders
                        ? t("Loading...", "à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")
                        : t("Refresh Orders", "à¦…à¦°à§à¦¡à¦¾à¦° à¦°à¦¿à¦«à§à¦°à§‡à¦¶")}
                    </button>

                    <button
                      type="button"
                      style={dangerButtonStyle}
                      disabled={
                        filteredOrders.length === 0 ||
                        loadingOrders ||
                        deletingAllOrders ||
                        Boolean(deletingOrderId)
                      }
                      onClick={deleteAllOrders}
                    >
                      {deletingAllOrders
                        ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                        : orderFilter === "all" && !search.trim()
                          ? t(`Delete All (${filteredOrders.length})`, `à¦¸à¦¬ à¦®à§à¦›à§à¦¨ (${filteredOrders.length})`)
                          : t(`Delete Filtered (${filteredOrders.length})`, `à¦«à¦¿à¦²à§à¦Ÿà¦¾à¦° à¦•à¦°à¦¾ à¦®à§à¦›à§à¦¨ (${filteredOrders.length})`)}
                    </button>
                  </div>
                }
              >
                {t("Order Management", "à¦…à¦°à§à¦¡à¦¾à¦° à¦®à§à¦¯à¦¾à¦¨à§‡à¦œà¦®à§‡à¦¨à§à¦Ÿ")}
              </SectionTitle>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  marginBottom: 16,
                }}
              >
                <input
                  style={{ ...inputStyle, flex: "1 1 220px" }}
                  placeholder={t("Search order ID, customer or status", "à¦…à¦°à§à¦¡à¦¾à¦° à¦†à¦‡à¦¡à¦¿, à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦¬à¦¾ à¦¸à§à¦Ÿà§à¦¯à¦¾à¦Ÿà¦¾à¦¸ à¦–à§à¦à¦œà§à¦¨")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                <select
                  style={{ ...inputStyle, width: "auto", minWidth: 160 }}
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                >
                  <option value="all">{t("All Orders", "à¦¸à¦¬ à¦…à¦°à§à¦¡à¦¾à¦°")}</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {loadingOrders && orders.length === 0 ? (
                <EmptyState>{t("Loading orders...", "à¦…à¦°à§à¦¡à¦¾à¦° à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}</EmptyState>
              ) : filteredOrders.length === 0 ? (
                <EmptyState>{t("No matching orders found.", "à¦•à§‹à¦¨à§‹ à¦…à¦°à§à¦¡à¦¾à¦° à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤")}</EmptyState>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      minWidth: 850,
                      borderCollapse: "collapse",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                        {[
                          "Order ID",
                          "Customer",
                          "Total",
                          "Status",
                          "Payment",
                          "Actions",
                        ].map((heading) => (
                          <th
                            key={heading}
                            style={{
                              padding: 12,
                              borderBottom: "1px solid #e5e7eb",
                              fontSize: 12,
                              color: "#6b7280",
                            }}
                          >
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {filteredOrders.map((order, index) => {
                        const id = getId(order);
                        const status = getOrderStatus(order);
                        const isPending = status === "pending";

                        return (
                          <tr key={id || index}>
                            <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                              {order?.orderNumber || `#${String(id || "").slice(-8)}`}
                            </td>

                            <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                              <div>{getOrderCustomer(order)}</div>
                              <small style={{ color: "#6b7280" }}>
                                {order?.customer?.email ||
                                  order?.user?.email ||
                                  order?.email ||
                                  ""}
                              </small>
                            </td>

                            <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                              {formatBDT(getOrderTotal(order))}
                            </td>

                            <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                              <span
                                style={{
                                  display: "inline-block",
                                  padding: "5px 9px",
                                  borderRadius: 20,
                                  background: isPending ? "#fef3c7" :
                                    status === "cancelled" ? "#fee2e2" : "#d1fae5",
                                  color: isPending ? "#92400e" :
                                    status === "cancelled" ? "#991b1b" : "#065f46",
                                  fontSize: 12,
                                  fontWeight: 700,
                                }}
                              >
                                {status}
                              </span>
                            </td>

                            <td style={{ padding: 12, borderBottom: "1px solid #eee", minWidth: 210 }}>
                              <div style={{ fontSize: 13, fontWeight: 700 }}>
                                {String(order?.paymentMethod || "cod").toUpperCase()}
                              </div>
                              <div style={{ marginTop: 4, color: "#6b7280", fontSize: 12 }}>
                                {t("Payment status:", "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ à¦¸à§à¦Ÿà§à¦¯à¦¾à¦Ÿà¦¾à¦¸:")}{" "}
                                {String(order?.paymentStatus || "unpaid").toLowerCase()}
                              </div>
                              {String(order?.paymentStatus || "").toLowerCase() === "failed" &&
                                order?.paymentRejectionReason && (
                                  <div style={{
                                    marginTop: 6,
                                    padding: 8,
                                    borderRadius: 6,
                                    background: "#fef2f2",
                                    color: "#b91c1c",
                                    fontSize: 12,
                                  }}>
                                    <strong>{t("Rejection reason:", "à¦ªà§à¦°à¦¤à§à¦¯à¦¾à¦–à§à¦¯à¦¾à¦¨à§‡à¦° à¦•à¦¾à¦°à¦£:")}</strong>{" "}
                                    {order.paymentRejectionReason}
                                  </div>
                                )}
                              {order?.paymentSenderNumber && (
                                <div style={{ marginTop: 4, fontSize: 12 }}>
                                  {t("Sender:", "à¦ªà§à¦°à§‡à¦°à¦•:")} {order.paymentSenderNumber}
                                </div>
                              )}
                              {order?.paymentTransactionId && (
                                <div style={{ marginTop: 4, fontSize: 12, overflowWrap: "anywhere" }}>
                                  {t("Transaction ID:", "à¦Ÿà§à¦°à¦¾à¦¨à¦œà§à¦¯à¦¾à¦•à¦¶à¦¨ à¦†à¦‡à¦¡à¦¿:")}{" "}
                                  {order.paymentTransactionId}
                                </div>
                              )}
                              {["bkash", "nagad"].includes(String(order?.paymentMethod || "").toLowerCase()) &&
                                String(order?.paymentStatus || "").toLowerCase() === "pending" && (
                                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                                    <button
                                      type="button"
                                      style={successButtonStyle}
                                      disabled={saving}
                                      onClick={() => updateAdminPaymentStatus(order, "paid")}
                                    >
                                      {t("Verify", "à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à§à¦¨")}
                                    </button>
                                    <button
                                      type="button"
                                      style={dangerButtonStyle}
                                      disabled={saving}
                                      onClick={() => updateAdminPaymentStatus(order, "failed")}
                                    >
                                      {t("Reject", "à¦¬à¦¾à¦¤à¦¿à¦² à¦•à¦°à§à¦¨")}
                                    </button>
                                  </div>
                                )}
                            </td>

                            <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                {status === "confirmed" && order?.barcodeVerification?.required === true && (
                                  <form onSubmit={(event) => scanOrderUnitBarcode(event, order)} style={{ display: "flex", gap: 6, flexWrap: "wrap", width: "100%" }}>
                                    <input
                                      value={orderBarcodeValues[id] || ""}
                                      onChange={(event) => setOrderBarcodeValues((current) => ({ ...current, [id]: event.target.value }))}
                                      placeholder={t("Scan reserved Unit ID", "Reserved Unit ID scan করুন")}
                                      autoComplete="off"
                                      aria-label={t("Scan reserved unit barcode for this order", "এই Order-এর Reserved Unit Barcode scan করুন")}
                                      style={{ ...inputStyle, flex: "1 1 190px", minWidth: 150, padding: "8px 9px", fontSize: 12 }}
                                    />
                                    <button
                                      type="submit"
                                      style={successButtonStyle}
                                      disabled={!String(orderBarcodeValues[id] || "").trim() || scanningBarcodeOrderId === id}
                                    >
                                      {scanningBarcodeOrderId === id ? t("Checking...", "যাচাই হচ্ছে...") : t("Verify Unit", "Unit Verify")}
                                    </button>
                                    <small style={{ width: "100%", color: "#64748b", fontSize: 11 }}>
                                      {t(`Verified ${order.barcodeVerification.scannedUnitCount || 0} / ${order.barcodeVerification.requiredUnitCount || 0} units`, `যাচাই হয়েছে ${order.barcodeVerification.scannedUnitCount || 0} / ${order.barcodeVerification.requiredUnitCount || 0} ইউনিট`)}
                                    </small>
                                  </form>
                                )}
                                {isPending && (
                                  <button
                                    type="button"
                                    style={successButtonStyle}
                                    disabled={saving}
                                    onClick={() => updateOrderStatus(order, "confirmed")}
                                  >
                                    {t("Confirm", "à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤ à¦•à¦°à§à¦¨")}
                                  </button>
                                )}

                                {!["cancelled", "delivered"].includes(status) && (
                                  <button
                                    type="button"
                                    style={dangerButtonStyle}
                                    disabled={saving}
                                    onClick={() => updateOrderStatus(order, "cancelled")}
                                  >
                                    {t("Cancel", "à¦¬à¦¾à¦¤à¦¿à¦²")}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  style={{ ...buttonStyle, color: "#dc2626", borderColor: "#fca5a5" }}
                                  disabled={saving || deletingAllOrders || deletingOrderId === id}
                                  onClick={() => deleteOrder(order)}
                                >
                                  {deletingOrderId === id
                                    ? t("Deleting...", "à¦®à§à¦›à¦›à§‡...")
                                    : t("Delete", "à¦®à§à¦›à§à¦¨")}
                                </button>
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
          </>
        )}


        {tab === "users" && (
          <section style={cardStyle}>
            <SectionTitle
              right={
                <button
                  type="button"
                  style={buttonStyle}
                  disabled={loadingUsers}
                  onClick={loadUsers}
                >
                  {loadingUsers
                    ? t("Loading...", "à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")
                    : t("Refresh Users", "à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦•à¦¾à¦°à§€ à¦°à¦¿à¦«à§à¦°à§‡à¦¶")}
                </button>
              }
            >
              {t("Customers & Role Management", "à¦—à§à¦°à¦¾à¦¹à¦• à¦“ à¦°à§‹à¦² à¦ªà¦°à¦¿à¦šà¦¾à¦²à¦¨à¦¾")}
            </SectionTitle>

            <p style={{ color: "#6b7280", fontSize: 13, marginTop: -6 }}>
              {t(
                "Only administrators should be able to manage user roles.",
                "à¦¶à§à¦§à§ à¦…à§à¦¯à¦¾à¦¡à¦®à¦¿à¦¨ à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦•à¦¾à¦°à§€à¦° à¦°à§‹à¦² à¦ªà¦°à¦¿à¦šà¦¾à¦²à¦¨à¦¾ à¦•à¦°à¦¤à§‡ à¦ªà¦¾à¦°à¦¬à§‡à¦¨à¥¤"
              )}
            </p>

            {loadingUsers && users.length === 0 ? (
              <EmptyState>{t("Loading users...", "à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦•à¦¾à¦°à§€ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}</EmptyState>
            ) : users.length === 0 ? (
              <EmptyState>{t("No users found.", "à¦•à§‹à¦¨à§‹ à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦•à¦¾à¦°à§€ à¦ªà¦¾à¦“à¦¯à¦¼à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤")}</EmptyState>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    minWidth: 650,
                    borderCollapse: "collapse",
                  }}
                >
                  <thead>
                    <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                      {[t("User", "à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦•à¦¾à¦°à§€"), t("Email", "à¦‡à¦®à§‡à¦‡à¦²"), t("Role", "à¦°à§‹à¦²"), t("Change Role", "à¦°à§‹à¦² à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨")].map((heading) => (
                        <th
                          key={heading}
                          style={{
                            padding: 12,
                            borderBottom: "1px solid #e5e7eb",
                            fontSize: 12,
                            color: "#6b7280",
                          }}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                      <tbody>
                        {users
                          .filter(
                            (user) =>
                              String(user.email || "").toLowerCase() !==
                              "1rahulhalder2027@gmail.com"
                          )
                          .map((user, index) => {
                      const userId = getId(user);
                      const currentRole = String(user.role || "customer").toLowerCase();
                      const isProtectedAdmin = currentRole === "admin";

                      return (
                        <tr key={userId || index}>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {user.name || user.fullName || "\u2014"}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {user.email || "\u2014"}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {currentRole}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {isProtectedAdmin ? (
                              <span style={{ color: "#6b7280", fontSize: 13 }}>
                                {t("Protected admin", "à¦¸à§à¦°à¦•à§à¦·à¦¿à¦¤ à¦…à§à¦¯à¦¾à¦¡à¦®à¦¿à¦¨")}
                              </span>
                            ) : (
                              <select
                                style={{ ...inputStyle, maxWidth: 200 }}
                                value={currentRole}
                                disabled={saving}
                                onChange={(e) => updateUserRole(user, e.target.value)}
                              >
                                <option value="customer">Customer</option>
                                <option value="moderator">Moderator</option>
                              </select>
                            )}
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

        
        {tab === "messages" && (
          <section style={cardStyle}>
            <div style={{ border: "1px solid #bfdbfe", background: "#eff6ff", borderRadius: 12, padding: 14, marginBottom: 20 }}>
              <SectionTitle
                right={
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      style={buttonStyle}
                      disabled={loadingStock}
                      onClick={loadStockNotifications}
                    >
                      {loadingStock
                        ? t("Loading...", "à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")
                        : t("Refresh", "à¦°à¦¿à¦«à§à¦°à§‡à¦¶")}
                    </button>

                    <button
                      type="button"
                      style={dangerButtonStyle}
                      disabled={
                        !stockNotifications.length ||
                        deletingAllStockNotifications ||
                        Boolean(deletingStockNotificationId)
                      }
                      onClick={deleteAllStockNotifications}
                    >
                      {deletingAllStockNotifications
                        ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                        : t("Delete All", "à¦¸à¦¬ à¦®à§à¦›à§à¦¨")}
                    </button>
                  </div>
                }
              >
                {t("Stock Availability Notifications", "à¦¸à§à¦Ÿà¦• à¦¨à§‹à¦Ÿà¦¿à¦«à¦¿à¦•à§‡à¦¶à¦¨")}
              </SectionTitle>
              <p style={{ margin: "0 0 12px", color: "#475569", fontSize: 13 }}>
                {t("Customers who requested an email when an out-of-stock product becomes available.", "à¦ªà¦£à§à¦¯ à¦¸à§à¦Ÿà¦•à§‡ à¦à¦²à§‡ à¦¯à§‡à¦¸à¦¬ à¦—à§à¦°à¦¾à¦¹à¦• à¦‡à¦®à§‡à¦‡à¦² à¦ªà§‡à¦¤à§‡ à¦šà§‡à§Ÿà§‡à¦›à§‡à¦¨à¥¤")}
              </p>
              {stockNotifications.length ? (
                <div style={{ display: "grid", gap: 8 }}>
                  {stockNotifications.map((item) => (
                    <div key={item._id} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(145px,1fr))", gap: 8, alignItems: "center", padding: 10, borderRadius: 8, background: "#fff", border: "1px solid #dbeafe" }}>
                      <strong style={{ fontSize: 13 }}>{item.productTitle}</strong>
                      <span style={{ fontSize: 12 }}>{item.customerName || "Customer"} Â· {item.email}</span>
                      <span style={{ fontSize: 12, color: "#64748b" }}>{new Date(item.createdAt).toLocaleString()}</span>
                      <strong style={{ fontSize: 12, color: item.status === "notified" ? "#059669" : "#d97706" }}>
                        {item.status === "notified" ? t("Email sent", "à¦‡à¦®à§‡à¦‡à¦² à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¹à§Ÿà§‡à¦›à§‡") : t("Pending", "à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦£")}
                      </strong>
                      <button
                        type="button"
                        style={dangerButtonStyle}
                        disabled={
                          deletingAllStockNotifications ||
                          Boolean(deletingStockNotificationId)
                        }
                        onClick={() => deleteStockNotification(item)}
                      >
                        {deletingStockNotificationId === String(item._id)
                          ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                          : t("Delete", "à¦®à§à¦›à§à¦¨")}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState>{t("No stock notification requests yet.", "à¦à¦–à¦¨à§‹ à¦•à§‹à¦¨à§‹ à¦¸à§à¦Ÿà¦• à¦¨à§‹à¦Ÿà¦¿à¦«à¦¿à¦•à§‡à¦¶à¦¨ à¦¨à§‡à¦‡à¥¤")}</EmptyState>
              )}
            </div>
            <SectionTitle
              right={
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <select
                    aria-label={t("Filter customer messages by date", "à¦®à§‡à¦¸à§‡à¦œà§‡à¦° à¦¤à¦¾à¦°à¦¿à¦– à¦«à¦¿à¦²à§à¦Ÿà¦¾à¦°")}
                    style={{ ...inputStyle, width: "auto", minWidth: 155 }}
                    value={messageDateFilter}
                    onChange={(e) => setMessageDateFilter(e.target.value)}
                  >
                    <option value="all">{t("All Messages", "à¦¸à¦¬ à¦®à§‡à¦¸à§‡à¦œ")}</option>
                    <option value="today">{t("Today", "à¦†à¦œ")}</option>
                    <option value="7days">{t("Last 7 Days", "à¦—à¦¤ à§­ à¦¦à¦¿à¦¨")}</option>
                    <option value="30days">{t("Last 30 Days", "à¦—à¦¤ à§©à§¦ à¦¦à¦¿à¦¨")}</option>
                    <option value="custom">{t("Custom Dates", "à¦¤à¦¾à¦°à¦¿à¦– à¦¬à§‡à¦›à§‡ à¦¨à¦¿à¦¨")}</option>
                  </select>

                  {messageDateFilter === "custom" && (
                    <>
                      <input
                        aria-label={t("Start date", "à¦¶à§à¦°à§à¦° à¦¤à¦¾à¦°à¦¿à¦–")}
                        type="date"
                        style={{ ...inputStyle, width: "auto" }}
                        value={messageStartDate}
                        max={messageEndDate || undefined}
                        onChange={(e) => setMessageStartDate(e.target.value)}
                      />

                      <input
                        aria-label={t("End date", "à¦¶à§‡à¦· à¦¤à¦¾à¦°à¦¿à¦–")}
                        type="date"
                        style={{ ...inputStyle, width: "auto" }}
                        value={messageEndDate}
                        min={messageStartDate || undefined}
                        onChange={(e) => setMessageEndDate(e.target.value)}
                      />
                    </>
                  )}

                  <button
                    type="button"
                    style={buttonStyle}
                    disabled={loadingMessages || deletingAllMessages || Boolean(deletingMessageId)}
                    onClick={loadMessages}
                  >
                    {loadingMessages
                      ? t("Loading...", "à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")
                      : t("Refresh", "à¦°à¦¿à¦«à§à¦°à§‡à¦¶")}
                  </button>
                </div>
              }
            >
              {t("Customer Messages", "à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦°à§‡à¦° à¦®à§‡à¦¸à§‡à¦œ")}
            </SectionTitle>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 16,
              }}
            >
              <span style={{ color: "#6b7280", fontSize: 13 }}>
                {t("Showing", "à¦¦à§‡à¦–à¦¾à¦¨à§‹ à¦¹à¦šà§à¦›à§‡")}{" "}
                <strong>{filteredMessages.length}</strong>{" "}
                {t("of", "à¦®à§‹à¦Ÿ")} {messages.length}{" "}
                {t("customer messages", "à¦Ÿà¦¿ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦®à§‡à¦¸à§‡à¦œ")}
              </span>

              <button
                type="button"
                style={dangerButtonStyle}
                disabled={
                  filteredMessages.length === 0 ||
                  deletingAllMessages ||
                  Boolean(deletingMessageId) ||
                  loadingMessages
                }
                onClick={deleteFilteredMessages}
              >
                {deletingAllMessages
                  ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                  : t(
                      "Delete All Filtered Messages",
                      "à¦«à¦¿à¦²à§à¦Ÿà¦¾à¦° à¦•à¦°à¦¾ à¦¸à¦¬ à¦®à§‡à¦¸à§‡à¦œ à¦®à§à¦›à§à¦¨"
                    )}
              </button>
            </div>

            {loadingMessages && messages.length === 0 ? (
              <EmptyState>
                {t("Loading messages...", "à¦®à§‡à¦¸à§‡à¦œ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}
              </EmptyState>
            ) : messages.length === 0 ? (
              <EmptyState>
                {t("No customer messages found.", "à¦•à§‹à¦¨à§‹ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦®à§‡à¦¸à§‡à¦œ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤")}
              </EmptyState>
            ) : filteredMessages.length === 0 ? (
              <EmptyState>
                {t(
                  "No customer messages match this date filter.",
                  "à¦à¦‡ à¦¤à¦¾à¦°à¦¿à¦– à¦«à¦¿à¦²à§à¦Ÿà¦¾à¦°à§‡ à¦•à§‹à¦¨à§‹ à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦° à¦®à§‡à¦¸à§‡à¦œ à¦¨à§‡à¦‡à¥¤"
                )}
              </EmptyState>
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                {filteredMessages.map((item, index) => {
                  const id = getId(item);
                  const history = Array.isArray(item.replies)
                    ? item.replies
                    : Array.isArray(item.replyHistory)
                      ? item.replyHistory
                      : [];

                  const isDeleting = deletingMessageId === id;

                  return (
                    <article
                      key={id || index}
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
                        <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                          <strong>
                            {item.name || item.fullName || item.customerName || "Customer"}
                          </strong>

                          <div style={{ color: "#6b7280", fontSize: 13, marginTop: 5 }}>
                            {item.email || "\u2014"}
                            {item.phone ? ` Â· ${item.phone}` : ""}
                          </div>

                          <div style={{ color: "#6b7280", fontSize: 12, marginTop: 5 }}>
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleString(
                                  lang === "bn" ? "bn-BD" : "en-BD"
                                )
                              : "\u2014"}
                          </div>
                        </div>

                        <button
                          type="button"
                          style={dangerButtonStyle}
                          disabled={
                            !id ||
                            Boolean(deletingMessageId) ||
                            deletingAllMessages
                          }
                          onClick={() => deleteFullMessage(item)}
                        >
                          {isDeleting
                            ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                            : t("Delete Message", "à¦®à§‡à¦¸à§‡à¦œ à¦®à§à¦›à§à¦¨")}
                        </button>
                      </div>

                      <div
                        style={{
                          marginTop: 14,
                          padding: 13,
                          background: "#f9fafb",
                          borderRadius: 9,
                          whiteSpace: "pre-wrap",
                          overflowWrap: "anywhere",
                          lineHeight: 1.7,
                        }}
                      >
                        {item.subject && (
                          <div style={{ fontWeight: 700, marginBottom: 6 }}>
                            {item.subject}
                          </div>
                        )}
                        {item.message || item.content || item.body || "\u2014"}
                      </div>

                      {history.length > 0 && (
                        <div style={{ marginTop: 16 }}>
                          <strong>
                            {t("Reply History", "à¦‰à¦¤à§à¦¤à¦°à§‡à¦° à¦‡à¦¤à¦¿à¦¹à¦¾à¦¸")} ({history.length})
                          </strong>

                          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
                            {history.map((reply, replyIndex) => (
                              <div
                                key={reply._id || reply.id || replyIndex}
                                style={{
                                  border: "1px solid #e5e7eb",
                                  borderRadius: 9,
                                  padding: 12,
                                  background: "#fff",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    gap: 8,
                                    flexWrap: "wrap",
                                    fontSize: 12,
                                    color: "#6b7280",
                                    marginBottom: 7,
                                  }}
                                >
                                  <span>
                                    {reply.senderRole === "admin"
                                      ? t("Support Team", "à¦¸à¦¾à¦ªà§‹à¦°à§à¦Ÿ à¦Ÿà¦¿à¦®")
                                      : reply.senderRole === "moderator"
                                        ? `Moderator (${String(reply.senderName || "Staff")
                                          .replace(/^Moderator\s*\(/i, "")
                                          .replace(/\)$/, "")
                                        })`
                                        : reply.senderName ||
                                        reply.repliedBy?.name ||
                                        reply.admin?.name ||
                                        reply.user?.name ||
                                        reply.authorName ||
                                        t("Support Team", "à¦¸à¦¾à¦ªà§‹à¦°à§à¦Ÿ à¦Ÿà¦¿à¦®")}
                                  </span>

                                  <span>
                                    {String(reply.visibility || "public").toLowerCase() === "private"
                                      ? t("Private", "à¦ªà§à¦°à¦¾à¦‡à¦­à§‡à¦Ÿ")
                                      : t("Public", "à¦ªà¦¾à¦¬à¦²à¦¿à¦•")}
                                    {" Â· "}
                                    {reply.createdAt
                                      ? new Date(reply.createdAt).toLocaleString(
                                          lang === "bn" ? "bn-BD" : "en-BD"
                                        )
                                      : "\u2014"}
                                  </span>
                                </div>

                                <div
                                  style={{
                                    whiteSpace: "pre-wrap",
                                    overflowWrap: "anywhere",
                                    lineHeight: 1.6,
                                  }}
                                >
                                  {reply.reply || reply.message || reply.text || "\u2014"}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div
                        style={{
                          borderTop: "1px solid #e5e7eb",
                          marginTop: 16,
                          paddingTop: 16,
                        }}
                      >
                        <button
                          type="button"
                          style={buttonStyle}
                          disabled={saving || deletingAllMessages || Boolean(deletingMessageId)}
                          onClick={() =>
                            setReplyingId((current) => (current === id ? null : id))
                          }
                        >
                          {replyingId === id
                            ? t("Close Reply", "à¦‰à¦¤à§à¦¤à¦° à¦¬à¦¨à§à¦§ à¦•à¦°à§à¦¨")
                            : t("Reply to Message", "à¦®à§‡à¦¸à§‡à¦œà§‡à¦° à¦‰à¦¤à§à¦¤à¦° à¦¦à¦¿à¦¨")}
                        </button>

                        {replyingId === id && (
                          <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                            <textarea
                              rows={4}
                              style={{ ...inputStyle, resize: "vertical" }}
                              placeholder={t("Write your reply...", "à¦†à¦ªà¦¨à¦¾à¦° à¦‰à¦¤à§à¦¤à¦° à¦²à¦¿à¦–à§à¦¨...")}
                              value={replyDrafts[id] || ""}
                              disabled={saving || isDeleting || deletingAllMessages}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [id]: e.target.value,
                                }))
                              }
                            />

                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                flexWrap: "wrap",
                              }}
                            >
                              <label style={{ fontSize: 13, color: "#4b5563" }}>
                                {t("Reply visibility:", "à¦‰à¦¤à§à¦¤à¦°à§‡à¦° à¦§à¦°à¦¨:")}
                              </label>

                              <select
                                style={{ ...inputStyle, width: "auto", minWidth: 140 }}
                                value={replyVisibility[id] || "public"}
                                disabled={saving || isDeleting || deletingAllMessages}
                                onChange={(e) =>
                                  setReplyVisibility((prev) => ({
                                    ...prev,
                                    [id]: e.target.value,
                                  }))
                                }
                              >
                                <option value="public">
                                  {t("Public Reply", "à¦ªà¦¾à¦¬à¦²à¦¿à¦• à¦‰à¦¤à§à¦¤à¦°")}
                                </option>
                                <option value="private">
                                  {t("Private Reply", "à¦ªà§à¦°à¦¾à¦‡à¦­à§‡à¦Ÿ à¦‰à¦¤à§à¦¤à¦°")}
                                </option>
                              </select>

                              <button
                                type="button"
                                style={primaryButtonStyle}
                                disabled={
                                  saving ||
                                  isDeleting ||
                                  deletingAllMessages ||
                                  !(replyDrafts[id] || "").trim()
                                }
                                onClick={() => replyToMessage(item)}
                              >
                                {saving
                                  ? t("Sending...", "à¦ªà¦¾à¦ à¦¾à¦¨à§‹ à¦¹à¦šà§à¦›à§‡...")
                                  : t("Send Reply", "à¦‰à¦¤à§à¦¤à¦° à¦ªà¦¾à¦ à¦¾à¦¨")}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}


        {tab === "courier" && (
          <section style={cardStyle}>
            <SectionTitle
              right={
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    style={{
                      ...buttonStyle,
                      background: "#dc2626",
                      color: "#fff",
                      border: "1px solid #dc2626",
                    }}
                    disabled={loadingOrders || courierOrders.length === 0}
                    onClick={deleteAllCourierOrders}
                  >
                    Delete All ({courierOrders.length})
                  </button>

                  <button
                  type="button"
                  style={buttonStyle}
                  disabled={loadingOrders}
                  onClick={loadOrders}
                >
                  {loadingOrders
                    ? t("Loading...", "à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")
                    : t("Refresh Orders", "à¦…à¦°à§à¦¡à¦¾à¦° à¦°à¦¿à¦«à§à¦°à§‡à¦¶")}
                </button>
                </div>
              }
            >
              {t("Courier Orders", "à¦•à§à¦°à¦¿à¦¯à¦¼à¦¾à¦° à¦…à¦°à§à¦¡à¦¾à¦°")}
            </SectionTitle>

            <p style={{ color: "#6b7280", fontSize: 13 }}>
              {t(
                "Confirmed and active orders ready for courier processing.",
                "à¦•à§à¦°à¦¿à¦¯à¦¼à¦¾à¦° à¦ªà§à¦°à¦¸à§‡à¦¸à¦¿à¦‚à¦¯à¦¼à§‡à¦° à¦œà¦¨à§à¦¯ à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤ à¦“ à¦šà¦²à¦®à¦¾à¦¨ à¦…à¦°à§à¦¡à¦¾à¦°à¥¤"
              )}
            </p>

            {loadingOrders && orders.length === 0 ? (
              <EmptyState>
                {t("Loading orders...", "à¦…à¦°à§à¦¡à¦¾à¦° à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")}
              </EmptyState>
            ) : courierOrders.length === 0 ? (
              <EmptyState>
                {t(
                  "No confirmed courier orders found. Confirm a pending order first, then refresh.",
                  "à¦•à§‹à¦¨à§‹ à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤ à¦•à§à¦°à¦¿à¦¯à¦¼à¦¾à¦° à¦…à¦°à§à¦¡à¦¾à¦° à¦¨à§‡à¦‡à¥¤ à¦ªà§à¦°à¦¥à¦®à§‡ Pending à¦…à¦°à§à¦¡à¦¾à¦° Confirm à¦•à¦°à§‡ Refresh à¦•à¦°à§à¦¨à¥¤"
                )}
              </EmptyState>
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                {courierOrders.map((order, index) => {
                  const orderId = getId(order);
                  const status = getOrderStatus(order);
                  const paymentStatus = String(order?.paymentStatus || "unpaid").toLowerCase();
                  const paymentMethod = String(order?.paymentMethod || "").toLowerCase();
                  const address = order?.shippingAddress || {};
                  const items = Array.isArray(order?.items) ? order.items : [];

                  const bookingText = [
                    "PREBOTIX - MANUAL COURIER BOOKING",
                    `Order: ${order?.orderNumber || orderId || "N/A"}`,
                    `Customer: ${address.fullName || getOrderCustomer(order)}`,
                    `Phone: ${address.phone || "N/A"}`,
                    `Address: ${address.addressLine || "N/A"}`,
                    `City: ${address.city || "N/A"}`,
                    `Items: ${items.map((item) =>
                      `${item?.name || item?.title || "Product"} x ${item?.quantity || 1}`
                    ).join(", ") || "N/A"}`,
                    `Subtotal: ${formatBDT(order?.subtotal)}`,
                    `Delivery fee: ${formatBDT(order?.deliveryFee)}`,
                    `COD fee: ${formatBDT(order?.codFee)}`,
                    `Total: ${formatBDT(getOrderTotal(order))}`,
                    `Payment: ${order?.paymentMethodLabel || order?.paymentMethod || "N/A"}`,
                    `Payment status: ${order?.paymentStatus || "unpaid"}`,
                    `Customer note: ${address.note || "None"}`,
                  ].join("\n");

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
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        <div>
                          <strong>
                            {order?.orderNumber || `#${String(orderId || "").slice(-8)}`}
                          </strong>
                          <p style={{ margin: "6px 0" }}>
                            {address.fullName || getOrderCustomer(order)}
                          </p>
                        </div>

                        <span
                          style={{
                            padding: "5px 10px",
                            borderRadius: 20,
                            background: "#dbeafe",
                            color: "#1d4ed8",
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {status.toUpperCase()}
                        </span>
                      </div>

                      <div style={{ marginTop: 10, lineHeight: 1.8 }}>
                        <div>
                          <strong>{t("Phone:", "à¦«à§‹à¦¨:")}</strong>{" "}
                          {address.phone || "N/A"}
                        </div>
                        <div>
                          <strong>{t("Address:", "à¦ à¦¿à¦•à¦¾à¦¨à¦¾:")}</strong>{" "}
                          {[address.addressLine, address.city]
                            .filter(Boolean)
                            .join(", ") || "N/A"}
                        </div>
                        <div>
                          <strong>{t("Payment:", "à¦ªà§‡à¦®à§‡à¦¨à§à¦Ÿ:")}</strong>{" "}
                          {order?.paymentMethodLabel ||
                            order?.paymentMethod ||
                            "N/A"}
                          {" Â· "}
                          {order?.paymentStatus || "unpaid"}
                        </div>
                      </div>

                      <div
                        style={{
                          marginTop: 12,
                          padding: 12,
                          borderRadius: 8,
                          background: "#f9fafb",
                        }}
                      >
                        <strong>{t("Items", "à¦ªà¦£à§à¦¯à¦¸à¦®à§‚à¦¹")}</strong>
                        {items.length ? (
                          <ul style={{ margin: "8px 0", paddingLeft: 20 }}>
                            {items.map((item, itemIndex) => (
                              <li key={item?._id || itemIndex}>
                                {item?.name || item?.title || "Product"}
                                {" Ã— "}
                                {item?.quantity || 1}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>N/A</p>
                        )}

                        <div>{t("Subtotal", "à¦¸à¦¾à¦¬à¦Ÿà§‹à¦Ÿà¦¾à¦²")}: {formatBDT(order?.subtotal)}</div>
                        <div>{t("Delivery Fee", "à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à¦¿ à¦šà¦¾à¦°à§à¦œ")}: {formatBDT(order?.deliveryFee)}</div>
                        <div>{t("COD Fee", "COD à¦šà¦¾à¦°à§à¦œ")}: {formatBDT(order?.codFee)}</div>
                        <strong>
                          {t("Order Total", "à¦¸à¦°à§à¦¬à¦®à§‹à¦Ÿ")}: {formatBDT(getOrderTotal(order))}
                        </strong>
                      </div>

                      {address.note && (
                        <p>
                          <strong>{t("Customer Note:", "à¦•à§à¦°à§‡à¦¤à¦¾à¦° à¦¨à§‹à¦Ÿ:")}</strong>{" "}
                          {address.note}
                        </p>
                      )}

                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          marginTop: 14,
                        }}
                      >
                        <button
                          type="button"
                          style={primaryButtonStyle}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(bookingText);
                              setError("");
                              setMessage(
                                t(
                                  "Courier booking details copied.",
                                  "à¦•à§à¦°à¦¿à¦¯à¦¼à¦¾à¦° à¦¬à§à¦•à¦¿à¦‚à¦¯à¦¼à§‡à¦° à¦¤à¦¥à§à¦¯ à¦•à¦ªà¦¿ à¦¹à¦¯à¦¼à§‡à¦›à§‡à¥¤"
                                )
                              );
                            } catch {
                              setError(
                                t(
                                  "Clipboard access failed. Allow clipboard permission in your browser.",
                                  "à¦•à¦ªà¦¿ à¦•à¦°à¦¾ à¦¯à¦¾à¦¯à¦¼à¦¨à¦¿à¥¤ à¦¬à§à¦°à¦¾à¦‰à¦œà¦¾à¦°à§‡à¦° Clipboard permission à¦ªà¦°à§€à¦•à§à¦·à¦¾ à¦•à¦°à§à¦¨à¥¤"
                                )
                              );
                            }
                          }}
                        >
                          {t("Copy Courier Details", "à¦•à§à¦°à¦¿à¦¯à¦¼à¦¾à¦° à¦¤à¦¥à§à¦¯ à¦•à¦ªà¦¿ à¦•à¦°à§à¦¨")}
                        </button>

                        {status === "confirmed" && (
                          <button
                            type="button"
                            style={successButtonStyle}
                            disabled={saving}
                            onClick={() => updateOrderStatus(order, "processing")}
                          >
                            {t("Mark Processing", "à¦ªà§à¦°à¦¸à§‡à¦¸à¦¿à¦‚ à¦¶à§à¦°à§ à¦•à¦°à§à¦¨")}
                          </button>
                        )}

                        {status === "processing" && (
                          <button
                            type="button"
                            style={successButtonStyle}
                            disabled={saving}
                            onClick={() => updateOrderStatus(order, "shipped")}
                          >
                            {t("Mark Shipped", "à¦¶à¦¿à¦ªà¦¡ à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦šà¦¿à¦¹à§à¦¨à¦¿à¦¤ à¦•à¦°à§à¦¨")}
                          </button>
                        )}

                        {status === "shipped" && (
                          <button
                            type="button"
                            style={successButtonStyle}
                            disabled={saving}
                            onClick={() => updateOrderStatus(order, "delivered")}
                          >
                            {t("Mark Delivered", "à¦¡à§‡à¦²à¦¿à¦­à¦¾à¦°à§à¦¡ à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦šà¦¿à¦¹à§à¦¨à¦¿à¦¤ à¦•à¦°à§à¦¨")}
                          </button>
                        )}

                        {status === "delivered" &&
                          paymentMethod === "cod" &&
                          paymentStatus !== "paid" && (
                            <button
                              type="button"
                              style={successButtonStyle}
                              disabled={saving || historyActionId === orderId}
                              onClick={() => updateAdminPaymentStatus(order, "paid")}
                            >
                              {saving ? "Saving..." : "Mark as Paid"}
                            </button>
                          )}

                        {status === "delivered" && paymentStatus === "paid" && (
                          <button
                            type="button"
                            style={primaryButtonStyle}
                            disabled={historyActionId === orderId}
                            onClick={() => completeOrder(order)}
                          >
                            {historyActionId === orderId ? "Saving..." : "Done"}
                          </button>
                        )}

                        {!order?.courier?.consignmentId && (
                          <button
                            type="button"
                            style={primaryButtonStyle}
                            onClick={() => setPathaoPanelOrderId((current) => current === String(orderId) ? "" : String(orderId))}
                          >
                            {pathaoPanelOrderId === String(orderId) ? "Close Pathao Form" : "Create Pathao Booking"}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={saving || historyActionId === orderId}
                          onClick={() => deleteCourierOrder(orderId)}
                          style={{
                            ...buttonStyle,
                            background: "#dc2626",
                            color: "#fff",
                            border: "1px solid #dc2626",
                          }}
                        >
                          Delete
                        </button>
                      </div>

                      {(pathaoPanelOrderId === String(orderId) || order?.courier?.consignmentId) && (
                        <PathaoBookingPanel
                          websiteName={generalSettings.websiteName || initialWebsiteName || "PreBotix"}
                          order={order}
                          request={request}
                          t={t}
                          onBooked={async () => {
                            await loadOrders({ silent: true });
                            setPathaoPanelOrderId("");
                            setMessage("Pathao booking details saved to this order.");
                          }}
                        />
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <p style={{ color: "#6b7280", fontSize: 12, marginTop: 16 }}>
              {t(
                `Create a Pathao booking through the secure ${generalSettings.websiteName || initialWebsiteName || "PreBotix"} backend. Pathao sandbox credentials must be configured on the backend.`,
                `à¦¨à¦¿à¦°à¦¾à¦ªà¦¦ ${generalSettings.websiteName || initialWebsiteName || "PreBotix"} backend-à¦à¦° à¦®à¦¾à¦§à§à¦¯à¦®à§‡ Pathao booking à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨à¥¤ Backend-à¦ Pathao sandbox credentials configure à¦¥à¦¾à¦•à¦¤à§‡ à¦¹à¦¬à§‡à¥¤`
              )}
            </p>
          </section>
        )}

        {tab === "moderatorApplications" && (
          <section style={cardStyle}>
            <SectionTitle
              right={
                <button
                  type="button"
                  style={buttonStyle}
                  disabled={loadingModeratorApplications}
                  onClick={loadModeratorApplications}
                >
                  {loadingModeratorApplications ? "Loading..." : "Refresh Applications"}
                </button>
              }
            >
              {t("Moderator Applications", "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦†à¦¬à§‡à¦¦à¦¨à¦¸à¦®à§‚à¦¹")}
            </SectionTitle>

            <p style={{ color: "#6b7280", fontSize: 13, marginTop: 0 }}>
              {t(
                "Review applications and securely download applicant CVs. Only approved applicants receive moderator access.",
                "à¦†à¦¬à§‡à¦¦à¦¨ à¦¯à¦¾à¦šà¦¾à¦‡ à¦•à¦°à§à¦¨ à¦à¦¬à¦‚ à¦¨à¦¿à¦°à¦¾à¦ªà¦¦à§‡ CV à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦•à¦°à§à¦¨à¥¤ à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤ à¦†à¦¬à§‡à¦¦à¦¨à¦•à¦¾à¦°à§€à¦°à¦¾à¦‡ à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦…à§à¦¯à¦¾à¦•à§à¦¸à§‡à¦¸ à¦ªà¦¾à¦¬à§‡à¥¤"
              )}
            </p>

            {loadingModeratorApplications && moderatorApplications.length === 0 ? (
              <EmptyState>Loading moderator applications...</EmptyState>
            ) : moderatorApplications.length === 0 ? (
              <EmptyState>No moderator applications found.</EmptyState>
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                {moderatorApplications.map((application) => {
                  const status = application.status || "pending";
                  const busy = moderatorApplicationActionId === application._id;

                  return (
                    <article
                      key={application._id}
                      style={{
                        border: "1px solid #e5e7eb",
                        borderRadius: 12,
                        padding: 16,
                        display: "grid",
                        gap: 12,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          flexWrap: "wrap",
                        }}
                      >
                        <strong style={{ fontSize: 16 }}>
                          {application.name}
                        </strong>

                        <span
                          style={{
                            padding: "5px 10px",
                            borderRadius: 20,
                            fontSize: 12,
                            fontWeight: 700,
                            textTransform: "capitalize",
                            background:
                              status === "approved"
                                ? "#dcfce7"
                                : status === "rejected"
                                  ? "#fee2e2"
                                  : "#fef3c7",
                            color:
                              status === "approved"
                                ? "#166534"
                                : status === "rejected"
                                  ? "#991b1b"
                                  : "#92400e",
                          }}
                        >
                          {status}
                        </span>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                          gap: 10,
                          fontSize: 13,
                        }}
                      >
                        <div><strong>Email:</strong> {application.email}</div>
                        <div><strong>Phone:</strong> {application.phone}</div>
                        <div><strong>Education:</strong> {application.education}</div>
                        <div><strong>Address:</strong> {application.address}</div>
                        <div>
                          <strong>Submitted:</strong>{" "}
                          {application.createdAt
                            ? new Date(application.createdAt).toLocaleString()
                            : "N/A"}
                        </div>
                      </div>

                      <div>
                        <strong style={{ fontSize: 13 }}>Skills & Experience</strong>
                        <p style={{ whiteSpace: "pre-wrap", margin: "5px 0 10px", fontSize: 13 }}>
                          {application.experience}
                        </p>

                        <strong style={{ fontSize: 13 }}>Why join {generalSettings.websiteName || initialWebsiteName || "PreBotix"}?</strong>
                        <p style={{ whiteSpace: "pre-wrap", margin: "5px 0", fontSize: 13 }}>
                          {application.reason}
                        </p>
                      </div>

                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          style={buttonStyle}
                          onClick={() => downloadModeratorApplicationCv(application)}
                        >
                          Download CV ({application.cvName || "CV"})
                        </button>

                        {status === "pending" && (
                          <>
                            <button
                              type="button"
                              style={successButtonStyle}
                              disabled={busy}
                              onClick={() => reviewModeratorApplication(application, "approve")}
                            >
                              {busy ? "Please wait..." : "Approve"}
                            </button>

                            <button
                              type="button"
                              style={dangerButtonStyle}
                              disabled={busy}
                              onClick={() => reviewModeratorApplication(application, "reject")}
                            >
                              {busy ? "Please wait..." : "Reject"}
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {tab === "moderatorWork" && (
          <div style={{ display: "grid", gap: 18 }}>
            <section style={cardStyle}>
              <SectionTitle
                right={
                  <button
                    type="button"
                    style={buttonStyle}
                    disabled={loadingModeratorWork}
                    onClick={() => loadModeratorWork(false)}
                  >
                    {loadingModeratorWork ? "Loading..." : "Refresh"}
                  </button>
                }
              >
                {t("Moderator Shift Settings", "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦¶à¦¿à¦«à¦Ÿ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸")}
              </SectionTitle>

              <p style={{ color: "#6b7280", fontSize: 13, lineHeight: 1.6 }}>
                Configure the work schedule used when moderators check in.
                Changes apply to future check-ins. Existing active shifts retain
                their original schedule.
              </p>

              <div style={{
                border: "1px solid #dbeafe",
                background: "#f8fbff",
                borderRadius: 12,
                padding: 16,
                display: "grid",
                gap: 14,
                marginBottom: 18,
              }}>
                <strong style={{ fontSize: 15 }}>
                  {t("Individual Moderator Shift", "à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦°à§‡à¦° à¦†à¦²à¦¾à¦¦à¦¾ à¦¶à¦¿à¦«à¦Ÿ")}
                </strong>

                <p style={{ margin: 0, color: "#64748b", fontSize: 13, lineHeight: 1.6 }}>
                  Select a moderator and configure their personal shift. These times are saved separately for each moderator.
                </p>

                <label>
                  <span style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                    Select Moderator
                  </span>
                  <select
                    style={inputStyle}
                    value={selectedModeratorShiftId}
                    disabled={!moderatorShiftList.length || savingModeratorPersonalShift}
                    onChange={(e) => {
                      const selected = moderatorShiftList.find(
                        (item) => String(item._id) === String(e.target.value)
                      );

                      setSelectedModeratorShiftId(e.target.value);
                      setSelectedModeratorShift({
                        shiftStart: selected?.shiftSettings?.shiftStart || "",
                        shiftEnd: selected?.shiftSettings?.shiftEnd || "",
                        weeklyOffDays: Array.isArray(selected?.shiftSettings?.weeklyOffDays) ? selected.shiftSettings.weeklyOffDays : [],
                        lateGraceMinutes: Number(selected?.shiftSettings?.lateGraceMinutes || 0),
                      });
                    }}
                  >
                    {!moderatorShiftList.length && (
                      <option value="">No moderators found</option>
                    )}
                    {moderatorShiftList.map((moderator) => (
                      <option key={moderator._id} value={moderator._id}>
                        {moderator.name || "Moderator"} ({moderator.email || "No email"})
                        {moderator.isBlocked ? " - Blocked" : ""}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedModeratorShiftId && (
                  <>
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                      gap: 14,
                    }}>
                      <label>
                        <span style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                          Shift Start
                        </span>
                        <input
                          type="time"
                          style={inputStyle}
                          value={selectedModeratorShift.shiftStart}
                          onChange={(e) =>
                            setSelectedModeratorShift((current) => ({
                              ...current,
                              shiftStart: e.target.value,
                            }))
                          }
                        />
                      </label>

                      <label>
                        <span style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                          Shift End
                        </span>
                        <input
                          type="time"
                          style={inputStyle}
                          value={selectedModeratorShift.shiftEnd}
                          onChange={(e) =>
                            setSelectedModeratorShift((current) => ({
                              ...current,
                              shiftEnd: e.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>

                    
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                      gap: 14,
                    }}>
                      <label>
                        <span style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                          Late Grace Period (minutes)
                        </span>
                        <input
                          type="number"
                          min="0"
                          max="300"
                          step="1"
                          style={inputStyle}
                          value={selectedModeratorShift.lateGraceMinutes}
                          onChange={(e) =>
                            setSelectedModeratorShift((current) => ({
                              ...current,
                              lateGraceMinutes: e.target.value === "" ? "" : Number(e.target.value),
                            }))
                          }
                        />
                      </label>
                    </div>

                    <div>
                      <strong style={{ display: "block", marginBottom: 10, fontSize: 13 }}>
                        Weekly Off Days
                      </strong>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, index) => (
                          <label
                            key={day}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "8px 10px",
                              border: "1px solid #d1d5db",
                              borderRadius: 8,
                              fontSize: 13,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={(selectedModeratorShift.weeklyOffDays || []).includes(index)}
                              onChange={() => toggleModeratorOffDay(index)}
                            />
                            {day}
                          </label>
                        ))}
                      </div>
                    </div><div>
                      <button
                        type="button"
                        style={primaryButtonStyle}
                        disabled={savingModeratorPersonalShift}
                        onClick={saveModeratorPersonalShift}
                      >
                        {savingModeratorPersonalShift
                          ? "Saving..."
                          : "Save Moderator Shift"}
                      </button>
                    </div>
                  </>
                )}
              </div>

              <div style={{ display: "grid", gap: 14 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={moderatorWorkSettings.scheduleEnabled}
                    onChange={(e) =>
                      setModeratorWorkSettings((current) => ({
                        ...current,
                        scheduleEnabled: e.target.checked,
                      }))
                    }
                  />
                  <strong>{t("Enable moderator shift schedule", "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦¶à¦¿à¦«à¦Ÿ à¦šà¦¾à¦²à§ à¦•à¦°à§à¦¨")}</strong>
                </label>

                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
                  gap: 14,
                }}>
                  <label>
                    <span style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                      Timezone
                    </span>
                    <input
                      style={inputStyle}
                      value={moderatorWorkSettings.timezone}
                      onChange={(e) =>
                        setModeratorWorkSettings((current) => ({
                          ...current,
                          timezone: e.target.value,
                        }))
                      }
                      placeholder="Asia/Dhaka"
                    />
                  </label>

                  <label>
                    <span style={{ display: "block", marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
                      Work Transition Gap (minutes)
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="1440"
                      step="1"
                      style={inputStyle}
                      value={moderatorWorkSettings.transitionGapMinutes}
                      onChange={(e) =>
                        setModeratorWorkSettings((current) => ({
                          ...current,
                          transitionGapMinutes: e.target.value === "" ? "" : Number(e.target.value),
                        }))
                      }
                    />
                    <small style={{ display: "block", marginTop: 5, color: "#6b7280", lineHeight: 1.5 }}>
                      Waiting time required after one moderator checks out before the next moderator can check in. Set 0 to disable.
                    </small>
                  </label>
                </div>

                <div>
                  <button
                    type="button"
                    style={primaryButtonStyle}
                    disabled={savingModeratorWork}
                    onClick={saveModeratorWorkSettings}
                  >
                    {savingModeratorWork ? "Saving..." : "Save Global Settings"}
                  </button>
                </div>
              </div>
            </section>

            <section style={cardStyle}>
              <SectionTitle
                right={
                  <div style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}>
                    <label style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      fontSize: 13,
                    }}>
                      Date
                      <input
                        type="date"
                        style={{ ...inputStyle, width: "auto" }}
                        value={moderatorAttendanceDate}
                        onChange={(e) => setModeratorAttendanceDate(e.target.value)}
                      />
                      <button
                        type="button"
                        style={buttonStyle}
                        onClick={() => setModeratorAttendanceDate("")}
                      >
                        All
                      </button>
                    </label>

                    <button
                      type="button"
                      style={dangerButtonStyle}
                      disabled={!moderatorAttendance.length || deletingAllAttendance || !!deletingAttendanceId}
                      onClick={deleteAllModeratorAttendance}
                    >
                      {deletingAllAttendance ? "Deleting..." : "Delete All"}
                    </button>
                  </div>
                }
              >
                {t("Moderator Attendance Records", "à¦®à¦¡à¦¾à¦°à§‡à¦Ÿà¦° à¦‰à¦ªà¦¸à§à¦¥à¦¿à¦¤à¦¿à¦° à¦°à§‡à¦•à¦°à§à¦¡")}
              </SectionTitle>

              {(() => {
                const records = moderatorAttendance.filter((record) =>
                  !moderatorAttendanceDate || record.workDate === moderatorAttendanceDate
                );

                if (!records.length) {
                  return <EmptyState>No attendance records found.</EmptyState>;
                }

                return (
                  <div style={{ display: "grid", gap: 12 }}>
                    {records.map((record) => {
                      const moderator = record.moderator || {};
                      const duration = (minutes) => {
                        const value = Math.max(0, Number(minutes || 0));
                        return `${Math.floor(value / 60)}h ${value % 60}m`;
                      };

                      return (
                        <article
                          key={record._id}
                          style={{
                            border: "1px solid #e5e7eb",
                            borderRadius: 10,
                            padding: 14,
                            display: "grid",
                            gap: 8,
                          }}
                        >
                          <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 10,
                            flexWrap: "wrap",
                          }}>
                            <strong>{moderator.name || "Moderator"}</strong>
                            <span style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: record.status?.includes("late") ? "#dc2626" : "#059669",
                            }}>
                              {record.status || "present"}
                            </span>
                          </div>

                          <span style={{ color: "#6b7280", fontSize: 12 }}>
                            {moderator.email || ""} Â· {record.workDate}
                            {record.isWeeklyOff ? " Â· Weekly Off" : ""}
                          </span>

                          <div style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit,minmax(125px,1fr))",
                            gap: 10,
                            fontSize: 13,
                          }}>
                            <div><span style={{ color: "#6b7280" }}>Check In</span><br /><strong>{record.checkIn ? new Date(record.checkIn).toLocaleTimeString() : "â€”"}</strong></div>
                            <div><span style={{ color: "#6b7280" }}>Check Out</span><br /><strong>{record.checkOut ? new Date(record.checkOut).toLocaleTimeString() : "Active"}</strong></div>
                            <div><span style={{ color: "#6b7280" }}>Late</span><br /><strong>{duration(record.lateMinutes)}</strong></div>
                            <div><span style={{ color: "#6b7280" }}>Break</span><br /><strong>{duration(record.breakMinutes)}</strong></div>
                            <div><span style={{ color: "#6b7280" }}>Working</span><br /><strong>{duration(record.workingMinutes)}</strong></div>
                            <div><span style={{ color: "#6b7280" }}>Overtime</span><br /><strong>{duration(record.overtimeMinutes)}</strong></div>
                            <div style={{
                              display: "flex",
                              justifyContent: "flex-end",
                              marginTop: 4,
                            }}>
                              <button
                                type="button"
                                style={dangerButtonStyle}
                                disabled={!!deletingAttendanceId || deletingAllAttendance}
                                onClick={() => deleteModeratorAttendance(record._id)}
                              >
                                {deletingAttendanceId === record._id ? "Deleting..." : "Delete"}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })()}
            </section>
          </div>
        )}

        {tab === "moderatorPermissions" && (
          <section style={{ ...cardStyle, display: "grid", gap: 16 }}>
            <div>
              <h2 style={{ margin: "0 0 6px" }}>Moderator Dashboard Access</h2>
              <p style={{ margin: 0, color: "#64748b", lineHeight: 1.6 }}>
                Choose which sections moderators can see and use. Disabled sections are also blocked by the backend, including direct API requests.
              </p>
            </div>
            {loadingModeratorDashboardTabs ? (
              <p>Loading permissionsâ€¦</p>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                {[
                  ["dashboard", "Dashboard"], ["orders", "Order Management"],
                  ["courier", "Courier Orders"], ["supply", "Supply"], ["supplyStock", "Supply Stock"], ["history", "Order History"],
                  ["messages", "Customer Messages"], ["sales", "My Sales"],
                  ["attendance", "Attendance"], ["earnings", "Earnings"],
                  ["profile", "Profile"],
                ].map(([key, label]) => (
                  <label key={key} style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, border: "1px solid #e5e7eb", borderRadius: 10, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={!!moderatorDashboardTabs[key]}
                      onChange={(event) => setModeratorDashboardTabs((current) => ({ ...current, [key]: event.target.checked }))}
                    />
                    <span style={{ fontWeight: 600 }}>{label}</span>
                    <span style={{ marginLeft: "auto", color: moderatorDashboardTabs[key] ? "#059669" : "#dc2626", fontSize: 12 }}>
                      {moderatorDashboardTabs[key] ? "Visible" : "Hidden"}
                    </span>
                  </label>
                ))}
              </div>
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" style={buttonStyle} disabled={loadingModeratorDashboardTabs || savingModeratorDashboardTabs} onClick={loadModeratorDashboardTabs}>Reload</button>
              <button type="button" style={primaryButtonStyle} disabled={loadingModeratorDashboardTabs || savingModeratorDashboardTabs} onClick={saveModeratorDashboardTabs}>
                {savingModeratorDashboardTabs ? "Savingâ€¦" : "Save Permissions"}
              </button>
            </div>
          </section>
        )}

        {visitedTabs.has("moderatorEarnings") && (
          <div style={{ display: tab === "moderatorEarnings" ? "block" : "none" }}>
            <AdminModeratorEarnings request={request} lang={lang} />
          </div>
        )}

        {visitedTabs.has("supply") && (
          <div style={{ display: tab === "supply" ? "block" : "none" }}>
            <SupplyDashboard request={request} lang={lang} isAdmin />
          </div>
        )}

        {visitedTabs.has("supplyStock") && (
          <div style={{ display: tab === "supplyStock" ? "block" : "none" }}>
            <SupplyStockDashboard request={request} lang={lang} isAdmin websiteName={generalSettings.websiteName || initialWebsiteName} />
          </div>
        )}

        {tab === "history" && (
          <section style={cardStyle}>
            <SectionTitle
              right={
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    style={buttonStyle}
                    disabled={historyLoading}
                    onClick={loadOrderHistory}
                  >
                    {historyLoading
                      ? t("Loading...", "à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...")
                      : t("Refresh History", "à¦¹à¦¿à¦¸à§à¦Ÿà§‹à¦°à¦¿ à¦°à¦¿à¦«à§à¦°à§‡à¦¶")}
                  </button>

                  <button
                    type="button"
                    style={{
                      ...buttonStyle,
                      background: "#dc2626",
                      color: "#fff",
                      borderColor: "#dc2626",
                    }}
                    disabled={deletingAllHistory || orderHistory.length === 0}
                    onClick={deleteAllHistory}
                  >
                    {deletingAllHistory ? "Deleting..." : "Delete All History"}
                  </button>
                </div>
              }
            >
              {t("Order History", "à¦…à¦°à§à¦¡à¦¾à¦° à¦¹à¦¿à¦¸à§à¦Ÿà§‹à¦°à¦¿")}
            </SectionTitle>

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                margin: "16px 0",
              }}
            >
              <input
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                placeholder={t(
                  "Search order, customer, email or phone",
                  "à¦…à¦°à§à¦¡à¦¾à¦°, à¦—à§à¦°à¦¾à¦¹à¦•, à¦‡à¦®à§‡à¦‡à¦² à¦¬à¦¾ à¦«à§‹à¦¨ à¦–à§à¦à¦œà§à¦¨"
                )}
                style={{ ...inputStyle, flex: "1 1 240px" }}
              />

              <select
                value={historyDateFilter}
                onChange={(event) => setHistoryDateFilter(event.target.value)}
                style={{ ...inputStyle, flex: "0 1 180px" }}
              >
                <option value="all">{t("All dates", "à¦¸à¦¬ à¦¤à¦¾à¦°à¦¿à¦–")}</option>
                <option value="today">{t("Today", "à¦†à¦œ")}</option>
                <option value="7days">{t("Last 7 days", "à¦—à¦¤ à§­ à¦¦à¦¿à¦¨")}</option>
                <option value="30days">{t("Last 30 days", "à¦—à¦¤ à§©à§¦ à¦¦à¦¿à¦¨")}</option>
              </select>
            </div>

            {historyLoading && orderHistory.length === 0 ? (
              <EmptyState>Loading Order History...</EmptyState>
            ) : visibleOrderHistory.length === 0 ? (
              <EmptyState>No History entries found.</EmptyState>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                {visibleOrderHistory.map((item) => (
                  <article
                    key={item._id}
                    style={{
                      border: "1px solid #e5e7eb",
                      borderRadius: 12,
                      padding: 16,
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
                      <div>
                        <strong>{item.orderNumber || item.orderId}</strong>
                        <p style={{ margin: "6px 0" }}>
                          {item.customerName || "Customer"}
                        </p>
                        <p style={{ margin: "4px 0", color: "#6b7280" }}>
                          {item.customerPhone || item.customerEmail || "No contact"}
                        </p>
                      </div>

                      <div>
                        <strong>{formatBDT(item.total)}</strong>
                        <p style={{ margin: "6px 0" }}>
                          Payment: {item.paymentStatus || "N/A"}
                        </p>
                        <p style={{ margin: "4px 0" }}>
                          Courier: {item.courier?.provider || "N/A"}
                        </p>
                      </div>
                    </div>

                    <p style={{ color: "#6b7280", fontSize: 12 }}>
                      Completed:{" "}
                      {item.completedAt
                        ? new Date(item.completedAt).toLocaleString()
                        : "N/A"}
                    </p>

                    <button
                      type="button"
                      style={buttonStyle}
                      disabled={historyActionId === item._id}
                      onClick={() => deleteHistoryEntry(item._id)}
                    >
                      {historyActionId === item._id
                        ? t("Deleting...", "à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à¦šà§à¦›à§‡...")
                        : t("Delete History Entry", "à¦¹à¦¿à¦¸à§à¦Ÿà§‹à¦°à¦¿ à¦à¦¨à§à¦Ÿà§à¦°à¦¿ à¦®à§à¦›à§à¦¨")}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
        <FloatingCalculator />

      </div>

  <style>{`
  @media (max-width: 640px) {
    table {
      font-size: 12px;
    }
  }
`}</style>
    </DashboardLayout>
    
  );
}
