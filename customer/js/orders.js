const ORDERS_API = "http://127.0.0.1:5001/api/orders/customer";
const SETTINGS_API = "http://127.0.0.1:5001/api/settings";

let customerOrders = [];

document.addEventListener("DOMContentLoaded", () => {
  const customerId = sessionStorage.getItem("customer_id") || 1;
  fetchCustomerOrders(customerId);
  loadCompanyFooter();
});

async function fetchCustomerOrders(customerId) {
  const container = document.getElementById("ordersList");

  try {
    const res = await fetch(`${ORDERS_API}/${customerId}?_t=${Date.now()}`);
    if (!res.ok) {
      throw new Error(`Server returned status: ${res.status}`);
    }

    const result = await res.json();

    if (!result.success || !result.data || result.data.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-box-open"></i>
          <h3>No Orders Found</h3>
          <p>You haven't placed any construction material orders yet.</p>
          <a href="products.html" class="shop-btn">Browse Materials</a>
        </div>`;
      document.getElementById("orderCount").innerText = "0";
      return;
    }

    customerOrders = result.data;
    document.getElementById("orderCount").innerText = customerOrders.length;
    renderOrders(customerOrders);

  } catch (err) {
    console.error("Orders Load Error:", err);
    container.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <h3>Unable to Load Orders</h3>
        <p>${err.message}. Check that Flask server is running on port 5001.</p>
      </div>`;
  }
}
// Helper to parse strings like "P Sand (6 Ton), Bricks (8 inch) (8 Brick)"
function parseMaterials(rawString) {
  if (!rawString || rawString === "-") return [];
  const items = rawString.split(",");
  const parsed = [];

  items.forEach((item) => {
    const trimmed = item.trim();
    // Match "Name (Qty Unit)" or "Name - Qty Unit"
    const match = trimmed.match(/^(.*?)(?:\s*[-:]|\s*\()\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)\)?$/);
    if (match) {
      parsed.push({
        material: match[1].trim(),
        quantity: match[2].trim(),
        unit: match[3].trim()
      });
    } else {
      parsed.push({
        material: trimmed,
        quantity: "-",
        unit: "-"
      });
    }
  });

  return parsed;
}

function renderOrders(orders) {
  const container = document.getElementById("ordersList");
  container.innerHTML = "";

  if (orders.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-box-open"></i>
        <h3>No Matching Orders</h3>
        <p>No orders matched your search criteria.</p>
      </div>`;
    return;
  }

  orders.forEach((o) => {
    const card = document.createElement("div");
    card.className = "order-card";

    const currentStatus = (o.delivery_status || o.status || "Pending").trim();
    const statusLower = currentStatus.toLowerCase();

    // 1. Delivery Date / Status Logic
    let deliveryInfoHtml = "";
    if (statusLower === "delivered") {
      deliveryInfoHtml = `
        <span class="delivery-status delivered">
          <i class="fa-solid fa-circle-check"></i> Delivered on <strong>${o.delivery_date || "Completed"}</strong>
        </span>`;
    } else if (o.delivery_date && o.delivery_date !== "null" && o.delivery_date !== "") {
      deliveryInfoHtml = `
        <span class="delivery-status scheduled">
          <i class="fa-solid fa-truck-clock"></i> To be delivered on <strong>${o.delivery_date}</strong>
        </span>`;
    } else {
      deliveryInfoHtml = `
        <span class="delivery-status pending">
          <i class="fa-solid fa-clock"></i> Status: <strong>${currentStatus}</strong>
        </span>`;
    }

    // 2. Parse Materials Table
    const materialsList = parseMaterials(o.materials);
    let tableRows = "";
    materialsList.forEach((m) => {
      tableRows += `
        <tr>
          <td><strong>${m.material}</strong></td>
          <td>${m.quantity}</td>
          <td>${m.unit}</td>
        </tr>`;
    });

    const formattedAmount = parseFloat(o.total_amount || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    card.innerHTML = `
      <div class="order-card-header">
        <div class="order-id-group">
          <span class="order-id">${o.order_id}</span>
          <span class="order-date"><i class="fa-regular fa-calendar"></i> Ordered: ${o.order_date}</span>
        </div>
        <div class="order-header-status">
          ${deliveryInfoHtml}
        </div>
      </div>

      <div class="order-card-body">
        <!-- Itemized Products Table -->
        <div class="order-table-container">
          <table class="order-items-table">
            <thead>
              <tr>
                <th>Product / Material</th>
                <th>Quantity</th>
                <th>Unit</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
        </div>

        <!-- Price & Action Button -->
        <div class="order-card-footer">
          <div class="amount-wrap">
            <span class="amount-label">Total Amount</span>
            <span class="amount-val">₹${formattedAmount}</span>
          </div>
          <a href="delivery-tracking.html?orderId=${encodeURIComponent(o.order_id)}" class="track-btn">
            <i class="fa-solid fa-truck-fast"></i> Track Delivery
          </a>
        </div>
      </div>
    `;

    container.appendChild(card);
  });
}

function filterOrders() {
  const query = document.getElementById("orderSearch").value.toLowerCase().trim();
  const filtered = customerOrders.filter((o) =>
    o.order_id.toLowerCase().includes(query) ||
    o.materials.toLowerCase().includes(query) ||
    (o.status && o.status.toLowerCase().includes(query))
  );
  renderOrders(filtered);
}

// Dynamic Footer Loader
async function loadCompanyFooter() {
  try {
    const res = await fetch(`${SETTINGS_API}?_t=${Date.now()}`);
    const result = await res.json();
    if (!result.success) return;

    const data = result.data || result.company || {};
    const contact = result.contact || {};

    const companyName = data.company_name || "Sri Nageswara Enterprises";
    const address = data.address || "Bengaluru, Karnataka";
    const phone = data.phone || contact.primary_phone || "+91 8147190234";
    const email = data.email || contact.support_email || "srinageswara.enterprise@gmail.com";

    if (document.getElementById("footerCompanyName")) document.getElementById("footerCompanyName").innerText = companyName;
    if (document.getElementById("copyCompanyName")) document.getElementById("copyCompanyName").innerText = companyName;
    if (document.getElementById("footerAddress")) document.getElementById("footerAddress").innerText = address;
    if (document.getElementById("footerPhone")) {
      document.getElementById("footerPhone").innerHTML = `<a href="tel:${phone}" style="color:#fff; text-decoration:none;">${phone}</a>`;
    }
    if (document.getElementById("footerEmail")) {
      document.getElementById("footerEmail").innerHTML = `<a href="mailto:${email}" style="color:#fff; text-decoration:none;">${email}</a>`;
    }
  } catch (err) {
    console.error("Footer load error:", err);
  }
}
function confirmCustomerLogout() {
  Swal.fire({
    title: "Log Out of Your Account?",
    text: "You will need to sign in again to place orders or submit reviews.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#475569",
    confirmButtonText: "Yes, Log Out",
    cancelButtonText: "Cancel",
    reverseButtons: true
  }).then((result) => {
    if (result.isConfirmed) {
      // 1. Wipe all customer session tokens and identifiers
      sessionStorage.clear();
      localStorage.removeItem("customer_id");
      localStorage.removeItem("customer_name");

      // 2. Display success feedback and redirect
      Swal.fire({
        icon: "success",
        title: "Logged Out",
        text: "You have been signed out successfully.",
        showConfirmButton: false,
        timer: 1200
      }).then(() => {
        window.location.href = "../login.html";
      });
    }
  });
}