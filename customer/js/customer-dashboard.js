const API = "http://127.0.0.1:5001/api/customer/dashboard";

// Retrieve customer ID from session or default to 17 (Priya)
let storedId = sessionStorage.getItem("customer_id");
if (!storedId || storedId === "undefined" || storedId === "null") {
  storedId = "17";
  sessionStorage.setItem("customer_id", "17");
}

async function loadDashboard() {
  try {
    const res = await fetch(`${API}/${storedId}?_t=${Date.now()}`);
    const result = await res.json();

    if (!result.success || !result.data) {
      document.getElementById("recentOrders").innerHTML = `
        <tr><td colspan="6" style="text-align:center; padding: 20px; color:#ef4444;">
          Failed to load dashboard data. Please check backend.
        </td></tr>`;
      return;
    }

    const { customer, orders, delivery, stats } = result.data;

    // 1. Set Exact Customer Name Across Headers & Banner
    const customerName = customer.customer_name
      ? customer.customer_name.charAt(0).toUpperCase() +
        customer.customer_name.slice(1)
      : "Customer";

    const setElementText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.innerText = text;
    };

    setElementText("sidebarCustomerName", customerName);
    setElementText("topNavCustomer", `Hi, ${customerName}!`);
    setElementText("bannerCustomerName", customerName);

    // Profile Details
    setElementText("profileSummaryName", customerName);
    setElementText("profileFullName", customerName);
    setElementText("profileSummaryEmail", customer.email || "-");
    setElementText("profileSummaryPhone", customer.phone || "-");
    setElementText("profileSummaryCity", customer.location || "-");
    setElementText("profileMemberSince", customer.member_since || "2026");

    // 2. Aggregate Statistics
    if (stats) {
      setElementText("statTotalOrders", stats.total_orders ?? 0);
      setElementText("statDelivered", stats.total_delivered ?? 0);
      setElementText("statMemberSince", stats.member_since || "2026");
    }

    // 3. Populate Recent Orders Table
    const tbody = document.getElementById("recentOrders");
    tbody.innerHTML = "";

    if (!orders || orders.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="6" style="text-align:center; padding: 25px; color:#64748b;">
          No orders found for this customer.
        </td></tr>`;
    } else {
      orders.forEach((o) => {
        // Resolve raw status safely
        const rawStatus = (
          o.status ||
          o.display_status ||
          o.raw_status ||
          "In-Transit"
        ).trim();

        // Normalise status text for display & class matching
        const displayStatus =
          rawStatus.toLowerCase() === "assigned"
            ? "Assigned"
            : rawStatus.toLowerCase() === "delivered"
              ? "Delivered"
              : rawStatus.toLowerCase() === "cancelled"
                ? "Cancelled"
                : "In-Transit";

        const statusClass = displayStatus.toLowerCase().replace(/[\s-]+/g, "");

        tbody.innerHTML += `
          <tr>
            <td><strong>${o.order_id}</strong></td>
            <td><div class="materials-cell" title="${o.materials}">${o.materials}</div></td>
            <td><strong>₹${parseFloat(o.total_amount || 0).toLocaleString("en-IN")}</strong></td>
            <td>
              <span class="status ${statusClass} ${displayStatus.toLowerCase()}">
                ${displayStatus}
              </span>
            </td>
            <td>${o.order_date || "-"}</td>
            <td>${o.delivery_date || "-"}</td>
          </tr>
        `;
      });
    }

    // 4. Populate Current Delivery Card
    const box = document.getElementById("deliverySummary");

    if (
      delivery &&
      delivery.driver_name &&
      delivery.driver_name !== "Assigning Driver..."
    ) {
      const activeStatus = delivery.delivery_status || "In Transit";
      box.innerHTML = `
        <div class="active-delivery-info">
          <div class="delivery-order-badge">
            <span>Order Reference: <strong>${delivery.order_id}</strong></span>
            <span class="status intransit in-transit">${activeStatus}</span>
          </div>

          <div class="delivery-details-row">
            <div class="delivery-meta-item">
              <i class="fa-solid fa-id-badge"></i>
              <div>
                <label>Assigned Driver</label>
                <p>${delivery.driver_name}</p>
              </div>
            </div>

            <div class="delivery-meta-item">
              <i class="fa-solid fa-phone"></i>
              <div>
                <label>Driver Phone</label>
                <p><a href="tel:${delivery.driver_phone}">${delivery.driver_phone}</a></p>
              </div>
            </div>

            <div class="delivery-meta-item">
              <i class="fa-solid fa-truck-moving"></i>
              <div>
                <label>Vehicle Number</label>
                <p>${delivery.vehicle_number || "Not Assigned"}</p>
              </div>
            </div>

            <div class="delivery-meta-item">
              <i class="fa-solid fa-calendar-check"></i>
              <div>
                <label>Scheduled Delivery</label>
                <p>${delivery.delivery_date || "Pending"}</p>
              </div>
            </div>
          </div>

          <a href="delivery-tracking.html?id=${delivery.delivery_id || ""}" class="track-btn">
            Track Delivery Live <i class="fa-solid fa-arrow-right"></i>
          </a>
        </div>
      `;
    } else if (delivery) {
      box.innerHTML = `
        <div class="pending-assignment-box">
          <i class="fa-solid fa-clipboard-check"></i>
          <div>
            <h3>Order Confirmed (${delivery.order_id})</h3>
            <p>Your order is confirmed. Sri Nageswara Enterprises is assigning a vehicle & delivery driver.</p>
          </div>
          <span class="status assigned">Awaiting Driver</span>
        </div>
      `;
    } else {
      box.innerHTML = `
        <div class="no-delivery-box">
          <i class="fa-solid fa-circle-check"></i>
          <div>
            <h3>No Active Deliveries</h3>
            <p>You currently do not have any pending or ongoing shipments.</p>
          </div>
        </div>
      `;
    }
  } catch (err) {
    console.error("Dashboard error:", err);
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
    reverseButtons: true,
  }).then((result) => {
    if (result.isConfirmed) {
      sessionStorage.clear();
      localStorage.removeItem("customer_id");
      localStorage.removeItem("customer_name");

      Swal.fire({
        icon: "success",
        title: "Logged Out",
        text: "You have been signed out successfully.",
        showConfirmButton: false,
        timer: 1200,
      }).then(() => {
        window.location.href = "../login.html";
      });
    }
  });
}

loadDashboard();