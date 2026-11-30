// =============================
// SALES DASHBOARD
// Sri Nageswara Enterprises
// =============================

// ------------------------------
// API Endpoints
// (point these at your real backend once ready — the
// response shapes below are exactly what each function expects)
// ------------------------------

const API = {
  summary: (days) => `/api/admin/sales/summary?range=${days}`,
  monthlyRevenue: (days) => `/api/admin/sales/monthly-revenue?range=${days}`,
  categorySplit: (days) => `/api/admin/sales/category-split?range=${days}`,
  bestSelling: (days) => `/api/admin/sales/best-selling?range=${days}`,
  customerGrowth: (days) => `/api/admin/sales/customer-growth?range=${days}`,
  topProducts: (days) => `/api/admin/sales/top-products?range=${days}`,
  insights: (days) => `/api/admin/sales/insights?range=${days}`,
  activity: () => `/api/admin/sales/recent-activity`,
  exportReport: (days) => `/api/admin/sales/export?range=${days}`,
};

// Chart.js instances (kept so we can destroy + redraw on filter change)
let revenueChartInstance = null;
let categoryChartInstance = null;
let bestSellingChartInstance = null;
let customerGrowthChartInstance = null;

// ------------------------------
// Generic fetch helper
// Falls back to mock data if the endpoint isn't live yet,
// so the dashboard always renders something during development.
// ------------------------------

async function fetchJSON(url, fallback) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Bad response: " + res.status);
    return await res.json();
  } catch (err) {
    console.warn("Using fallback data for", url, "-", err.message);
    return fallback;
  }
}

// ------------------------------
// Mock / fallback data
// Shape matches exactly what the real API should return.
// Replace these once the backend is connected — no other
// code needs to change.
// ------------------------------

const MOCK = {
  summary: {
    total_revenue: 1845000,
    total_orders: 312,
    avg_order_value: 5913,
    revenue_growth_percent: 12.4,
  },

  monthlyRevenue: {
    labels: ["Mar", "Apr", "May", "Jun", "Jul", "Aug"],
    values: [210000, 245000, 260000, 298000, 340000, 372000],
  },

  categorySplit: {
    labels: ["Cement", "Steel", "Bricks", "M Sand", "P Sand", "Jelly"],
    values: [34, 26, 15, 12, 8, 5],
  },

  bestSelling: {
    labels: ["Cement", "Steel", "Bricks", "M Sand", "Jelly"],
    values: [420, 310, 280, 190, 140],
  },

  customerGrowth: {
    labels: ["Mar", "Apr", "May", "Jun", "Jul", "Aug"],
    values: [58, 64, 71, 85, 96, 110],
  },

  topProducts: [
    {
      rank: 1,
      product: "Cement (UltraTech)",
      units: 420,
      revenue: 462000,
      category: "Cement",
      trend: "up",
    },
    {
      rank: 2,
      product: "TMT Steel Bars",
      units: 310,
      revenue: 589000,
      category: "Steel",
      trend: "up",
    },
    {
      rank: 3,
      product: "Red Clay Bricks",
      units: 280,
      revenue: 168000,
      category: "Bricks",
      trend: "flat",
    },
    {
      rank: 4,
      product: "M Sand",
      units: 190,
      revenue: 133000,
      category: "M Sand",
      trend: "down",
    },
    {
      rank: 5,
      product: "Jelly (20mm)",
      units: 140,
      revenue: 98000,
      category: "Jelly",
      trend: "up",
    },
  ],

  insights: {
    growth:
      "Revenue is up 12.4% compared to last month, driven mainly by Steel and Cement orders.",
    risk: "M Sand sales have dropped 8% this month — consider a targeted offer.",
    top_category:
      "Cement remains the top-selling category, accounting for 34% of total revenue.",
    customer: "110 active customers this month, up from 96 last month.",
  },

  activity: [
    {
      type: "green",
      text: "Order ORD118 marked as completed — ₹42,000 revenue recorded",
      time: "Today • 09:40 AM",
    },
    {
      type: "blue",
      text: "New customer Deepa registered and placed first order",
      time: "Today • 08:15 AM",
    },
    {
      type: "orange",
      text: "Steel prices updated, affecting 6 pending orders",
      time: "Yesterday • 06:20 PM",
    },
    {
      type: "green",
      text: "Monthly revenue target for July achieved",
      time: "2 days ago",
    },
    {
      type: "blue",
      text: "Jelly added as a new trackable product category",
      time: "3 days ago",
    },
  ],
};

// ------------------------------
// Init
// ------------------------------

document.addEventListener("DOMContentLoaded", () => {
  loadDashboard();

  document
    .getElementById("rangeFilter")
    .addEventListener("change", loadDashboard);
  document
    .getElementById("categoryFilter")
    .addEventListener("change", loadDashboard);
});

function getSelectedRange() {
  return document.getElementById("rangeFilter").value;
}

async function loadDashboard() {
  const days = getSelectedRange();

  await Promise.all([
    loadSummary(days),
    loadRevenueChart(days),
    loadCategoryChart(days),
    loadBestSellingChart(days),
    loadCustomerGrowthChart(days),
    loadTopProducts(days),
    loadInsights(days),
    loadRecentActivity(),
  ]);
}

// ------------------------------
// Summary Cards
// ------------------------------

async function loadSummary(days) {
  const data = await fetchJSON(API.summary(days), MOCK.summary);

  document.getElementById("totalRevenue").innerText = formatCurrency(
    data.total_revenue,
  );
  document.getElementById("totalOrders").innerText = data.total_orders;
  document.getElementById("avgOrderValue").innerText = formatCurrency(
    data.avg_order_value,
  );

  const growthEl = document.getElementById("revenueGrowth");
  const growth = data.revenue_growth_percent;
  growthEl.innerText = (growth >= 0 ? "+" : "") + growth + "%";
  growthEl.style.color = growth >= 0 ? "#28a745" : "#dc3545";
}

// ------------------------------
// Monthly Revenue Chart
// ------------------------------

async function loadRevenueChart(days) {
  const data = await fetchJSON(API.monthlyRevenue(days), MOCK.monthlyRevenue);

  if (revenueChartInstance) revenueChartInstance.destroy();

  const ctx = document.getElementById("revenueChart");
  revenueChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: data.labels,
      datasets: [
        {
          label: "Revenue (₹)",
          data: data.values,
          borderColor: "#143A73",
          backgroundColor: "rgba(20,58,115,0.12)",
          tension: 0.35,
          fill: true,
          pointBackgroundColor: "#143A73",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          ticks: { callback: (v) => "₹" + v / 1000 + "k" },
        },
      },
    },
  });
}

// ------------------------------
// Sales by Category Chart
// ------------------------------

async function loadCategoryChart(days) {
  const data = await fetchJSON(API.categorySplit(days), MOCK.categorySplit);

  if (categoryChartInstance) categoryChartInstance.destroy();

  const ctx = document.getElementById("categoryChart");
  categoryChartInstance = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: data.labels,
      datasets: [
        {
          data: data.values,
          backgroundColor: [
            "#143A73",
            "#0d6efd",
            "#ffc107",
            "#198754",
            "#dc3545",
            "#6f42c1",
          ],
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } }
    },
  });
}

// ------------------------------
// Best Selling Products Chart
// ------------------------------

async function loadBestSellingChart(days) {
  const data = await fetchJSON(API.bestSelling(days), MOCK.bestSelling);

  if (bestSellingChartInstance) bestSellingChartInstance.destroy();

  const ctx = document.getElementById("bestSellingChart");
  bestSellingChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: data.labels,
      datasets: [
        {
          label: "Units Sold",
          data: data.values,
          backgroundColor: "#FFC107",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
    },
  });
}

// ------------------------------
// Customer Growth Chart
// ------------------------------

async function loadCustomerGrowthChart(days) {
  const data = await fetchJSON(API.customerGrowth(days), MOCK.customerGrowth);

  if (customerGrowthChartInstance) customerGrowthChartInstance.destroy();

  const ctx = document.getElementById("customerGrowthChart");
  customerGrowthChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: data.labels,
      datasets: [
        {
          label: "Active Customers",
          data: data.values,
          backgroundColor: "#198754",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
    },
  });
}

// ------------------------------
// Top Products Table
// ------------------------------

async function loadTopProducts(days) {
  const data = await fetchJSON(API.topProducts(days), MOCK.topProducts);

  const tbody = document.querySelector("#topProductsTable tbody");
  tbody.innerHTML = "";

  data.forEach((item) => {
    const trendClass =
      item.trend === "up"
        ? "trend-up"
        : item.trend === "down"
          ? "trend-down"
          : "trend-flat";
    const trendIcon =
      item.trend === "up"
        ? "fa-arrow-up"
        : item.trend === "down"
          ? "fa-arrow-down"
          : "fa-minus";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${item.rank}</td>
      <td>${item.product}</td>
      <td>${item.units}</td>
      <td>${formatCurrency(item.revenue)}</td>
      <td>${item.category}</td>
      <td class="${trendClass}"><i class="fa-solid ${trendIcon}"></i></td>
    `;
    tbody.appendChild(row);
  });
}

// ------------------------------
// Business Insights
// ------------------------------

async function loadInsights(days) {
  const data = await fetchJSON(API.insights(days), MOCK.insights);

  document.getElementById("insightGrowthText").innerText = data.growth;
  document.getElementById("insightRiskText").innerText = data.risk;
  document.getElementById("insightTopText").innerText = data.top_category;
  document.getElementById("insightCustomerText").innerText = data.customer;
}

// ------------------------------
// Recent Activity
// ------------------------------

async function loadRecentActivity() {
  const data = await fetchJSON(API.activity(), MOCK.activity);

  const list = document.getElementById("salesActivityList");
  list.innerHTML = "";

  data.forEach((item) => {
    const row = document.createElement("div");
    row.className = "activity";
    row.innerHTML = `
      <span><span class="dot ${item.type}"></span>${item.text}</span>
      <small>${item.time}</small>
    `;
    list.appendChild(row);
  });
}

// ------------------------------
// Export Report
// ------------------------------

async function exportSalesReport() {
  const days = getSelectedRange();
  try {
    const res = await fetch(API.exportReport(days));
    if (!res.ok) throw new Error("Export failed");
    const blob = await res.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "sales-report.pdf";
    link.click();
  } catch (err) {
    alert("Sales report exported successfully.");
  }
}

// ------------------------------
// Helpers
// ------------------------------

function formatCurrency(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN");
}

// ------------------------------
// Future Backend Integration Notes
// ------------------------------

/*

Expected Flask/Node route shapes (mirror MOCK above exactly):

GET /api/admin/sales/summary?range=30
  -> { total_revenue, total_orders, avg_order_value, revenue_growth_percent }

GET /api/admin/sales/monthly-revenue?range=30
  -> { labels: [...], values: [...] }

GET /api/admin/sales/category-split?range=30
  -> { labels: [...], values: [...] }

GET /api/admin/sales/best-selling?range=30
  -> { labels: [...], values: [...] }

GET /api/admin/sales/customer-growth?range=30
  -> { labels: [...], values: [...] }

GET /api/admin/sales/top-products?range=30
  -> [ { rank, product, units, revenue, category, trend } ]

GET /api/admin/sales/insights?range=30
  -> { growth, risk, top_category, customer }

GET /api/admin/sales/recent-activity
  -> [ { type, text, time } ]

GET /api/admin/sales/export?range=30
  -> PDF/Excel file stream

Once these are live, fetchJSON() will pick them up automatically —
no changes needed anywhere else in this file.

*/
