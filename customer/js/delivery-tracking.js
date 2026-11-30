const TRACKING_API = "http://127.0.0.1:5001/api/deliveries/track";
const SETTINGS_API = "http://127.0.0.1:5001/api/settings";

document.addEventListener("DOMContentLoaded", () => {
  const urlParams = new URLSearchParams(window.location.search);
  const orderIdParam = urlParams.get("orderId") || "ORD1003";

  // Pre-fill search input and run query
  document.getElementById("orderSearchInput").value = orderIdParam;
  fetchTrackingData(orderIdParam);

  // Search button click
  document.getElementById("trackBtn").addEventListener("click", () => {
    const val = document.getElementById("orderSearchInput").value.trim();
    if (!val) {
      Swal.fire({
        icon: "warning",
        title: "Order ID Missing",
        text: "Please enter an order ID to view tracking info.",
        confirmButtonColor: "#0b1536",
      });
      return;
    }
    fetchTrackingData(val);
  });

  // Enter key press in input
  document
    .getElementById("orderSearchInput")
    .addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        document.getElementById("trackBtn").click();
      }
    });

  // Load footer company info
  loadCompanyFooter();
});

async function fetchTrackingData(orderId) {
  try {
    const res = await fetch(
      `${TRACKING_API}/${encodeURIComponent(orderId)}?_t=${Date.now()}`,
    );
    const result = await res.json();

    if (!res.ok || !result.success) {
      Swal.fire({
        icon: "error",
        title: "Order Not Found",
        text: result.message || `No tracking history found for "${orderId}".`,
        confirmButtonColor: "#0b1536",
      });
      return;
    }

    renderTrackingDashboard(result.data);
  } catch (err) {
    console.error("Tracking Error:", err);
    Swal.fire({
      icon: "error",
      title: "Connection Error",
      text: "Unable to connect to delivery tracking service.",
      confirmButtonColor: "#0b1536",
    });
  }
}

function renderTrackingDashboard(data) {
  // 1. Delivery Details (Left Card)
  document.getElementById("custName").innerText = data.customer_name || "---";
  document.getElementById("custPhone").innerText = data.phone || "---";
  document.getElementById("custAddress").innerText =
    data.address || "Bengaluru";
  document.getElementById("custDriver").innerText =
    data.driver_name || "Pending";
  document.getElementById("custVehicle").innerText =
    data.vehicle_number || "Pending Allocation";

  // 2. Material Details (Right Card Table)
  const tbody = document.getElementById("materialsBody");
  tbody.innerHTML = "";
  const items = data.items || [];

  if (items.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:#888;">No materials linked to order</td></tr>`;
  } else {
    items.forEach((m) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${m.material}</td>
        <td>${m.quantity}</td>
        <td>${m.unit}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // 3. ETA Badge & Date Header
  document.getElementById("etaBadge").innerHTML =
    `<i class="fa-regular fa-clock"></i> ${data.notes || "ETA: 40 mins"}`;

  const history = data.timeline_history || [];
  const dateHeader =
    history.length > 0 && history[0].display_date
      ? history[0].display_date
      : data.order_date_formatted || "14 SEP 2026";
  document.getElementById("timelineDate").innerText = dateHeader.toUpperCase();

  // 4. Build Timeline Nodes
  const timeline = document.getElementById("timelineList");
  timeline.innerHTML = "";

  // Step A: Order Confirmed
  const hasHistory = history.length > 0;
  timeline.appendChild(
    createTimelineItem(
      "Order Confirmed",
      "",
      data.order_time || "8:43 PM",
      hasHistory,
    ),
  );

  // Determine delivery status
  const isDelivered =
    (data.delivery_status || data.order_status || "").toLowerCase() ===
    "delivered";

  // Identify the exact Delivered checkpoint date from history
  let deliveredCheckpoint = history.find(
    (h) => (h.status || "").toLowerCase() === "delivered",
  );

  const actualDeliveryDate =
    deliveredCheckpoint &&
    (deliveredCheckpoint.display_date || deliveredCheckpoint.update_date)
      ? deliveredCheckpoint.display_date || deliveredCheckpoint.update_date
      : data.delivery_date_formatted || "Today";

  // Step B: Intermediate Checkpoints (Dispatched, Reached, Delivered)
  history.forEach((u, index) => {
    const loc = u.current_location ? `(${u.current_location})` : "";
    const isCurrentDeliveredCheckpoint =
      (u.status || "").toLowerCase() === "delivered";

    // If it's already the Delivered item in history, don't show the dotted line going down
    const showDottedLine = !isCurrentDeliveredCheckpoint;
    timeline.appendChild(
      createTimelineItem(u.status, loc, u.time_formatted, showDottedLine),
    );
  });

  // Step C: Final Milestone Indicator
  if (isDelivered) {
    const finalItem = document.createElement("div");
    finalItem.className = "timeline-node final-delivered";
    finalItem.innerHTML = `
      <div class="node-left">
        <strong style="color: #16a34a;"><i class="fa-solid fa-circle-check"></i> Order Delivered on ${actualDeliveryDate}</strong>
      </div>
      <div class="node-right" style="color: #16a34a; font-weight: 700;">
        Completed
      </div>
    `;
    timeline.appendChild(finalItem);
  } else {
    timeline.appendChild(
      createTimelineItem(
        "Estimated Delivery",
        "",
        `Est: ${data.delivery_date_formatted || "Pending"}`,
        false,
      ),
    );
  }
}

function createTimelineItem(title, location, time, showDottedLine = true) {
  const node = document.createElement("div");
  node.className = "timeline-node";
  node.innerHTML = `
    <div class="node-left">
      <strong>${title}</strong> <span class="node-loc">${location}</span>
      ${showDottedLine ? '<div class="node-dotted"></div>' : ""}
    </div>
    <div class="node-right">${time}</div>
  `;
  return node;
}

// Load company footer info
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
    const email =
      data.email ||
      contact.support_email ||
      "srinageswara.enterprise@gmail.com";

    if (document.getElementById("footerCompanyName"))
      document.getElementById("footerCompanyName").innerText = companyName;
    if (document.getElementById("copyCompanyName"))
      document.getElementById("copyCompanyName").innerText = companyName;
    if (document.getElementById("footerAddress"))
      document.getElementById("footerAddress").innerText = address;
    if (document.getElementById("footerPhone")) {
      document.getElementById("footerPhone").innerHTML =
        `<a href="tel:${phone}" style="color:#fff; text-decoration:none;">${phone}</a>`;
    }
    if (document.getElementById("footerEmail")) {
      document.getElementById("footerEmail").innerHTML =
        `<a href="mailto:${email}" style="color:#fff; text-decoration:none;">${email}</a>`;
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
