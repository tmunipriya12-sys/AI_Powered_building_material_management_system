// =====================================================
// DELIVERY MANAGEMENT (ADMIN MODULE)
// Sri Nageswara Enterprises
// =====================================================

const ADMIN_BASE_URL = "http://127.0.0.1:5001/api";
const ADMIN_DELIVERY_API = `${ADMIN_BASE_URL}/deliveries`;

let deliveries = [];
let availableDrivers = [];
let targetDeliveryId = null;
let targetDeliveryOrderId = null;

document.addEventListener("DOMContentLoaded", () => {
  loadDeliveries();
  setupFilterListeners();
});

function formatTime12h(timeStr) {
  if (!timeStr) return "";
  const parts = timeStr.toString().split(":");
  if (parts.length < 2) return timeStr;
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1];
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  const strHours = hours < 10 ? "0" + hours : hours;
  return `${strHours}:${minutes} ${ampm}`;
}

// --------------------------------------------------
// FETCH DELIVERIES
// --------------------------------------------------
async function loadDeliveries() {
  const tbody = document.getElementById("deliveryTableBody");
  if (tbody) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 25px;">Loading deliveries...</td></tr>`;
  }

  try {
    const res = await fetch(`${ADMIN_DELIVERY_API}?_t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();

    deliveries = result.data || [];
    displayDeliveries(deliveries);
    updateCards();
    await loadDriverFilter();
  } catch (err) {
    console.error("Failed to load deliveries:", err);
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="color: #dc3545; text-align: center; padding: 25px;">
            <i class="fa-solid fa-triangle-exclamation"></i> Error loading deliveries. Check backend connection.
          </td>
        </tr>
      `;
    }
  }
}

// --------------------------------------------------
// RENDER TABLE ROWS
// --------------------------------------------------
function displayDeliveries(data) {
  const tbody = document.getElementById("deliveryTableBody");
  if (!tbody) return;

  tbody.innerHTML = "";

  if (!data || data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="padding: 25px; text-align: center; color: #64748b;">No deliveries found.</td></tr>`;
    return;
  }

  data.forEach((d) => {
    const rawStatus = (d.status && d.status.toString().trim() !== "") ? d.status.toString().trim() : "Pending";
    const statusClass = rawStatus.toLowerCase().replace(/\s+/g, "");

    const formattedTime = formatTime12h(d.delivery_time);
    const dateDisplay = d.delivery_date
      ? formattedTime
        ? `${d.delivery_date} <small style="color: #64748b;">(${formattedTime})</small>`
        : d.delivery_date
      : "-";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${d.delivery_id}</strong></td>
      <td>${d.order_id || "-"}</td>
      <td>${d.customer_name || "Guest"}</td>
      <td>${d.driver_name || "Not Assigned"}</td>
      <td>${d.vehicle_number && d.vehicle_number !== "-" ? d.vehicle_number : "-"}</td>
      <td style="white-space: nowrap;">${dateDisplay}</td>
      <td>
        <span class="status ${statusClass}">
          ${rawStatus}
        </span>
      </td>
      <td>
        <div class="action-btn-group">
          <button 
            type="button" 
            class="action-btn btn-blue" 
            title="View Details" 
            onclick="viewDelivery('${d.delivery_id}')">
            <i class="fa-solid fa-eye"></i>
          </button>
          <button 
            type="button" 
            class="action-btn btn-amber" 
            title="Update Delivery" 
            onclick="updateDelivery('${d.delivery_id}')">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button 
            type="button" 
            class="action-btn btn-red" 
            title="Manage Delivery" 
            onclick="cancelDelivery('${d.delivery_id}', '${d.order_id}')">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function updateCards() {
  const totalEl = document.getElementById("totalDeliveries");
  const pendingEl = document.getElementById("pendingDeliveries");
  const completedEl = document.getElementById("completedDeliveries");
  const delayedEl = document.getElementById("delayedDeliveries");

  if (totalEl) totalEl.innerText = deliveries.length;
  if (pendingEl) {
    pendingEl.innerText = deliveries.filter((d) => {
      const s = (d.status || "").toLowerCase();
      return s === "assigned" || s === "loading" || s === "in transit" || s === "pending";
    }).length;
  }
  if (completedEl) {
    completedEl.innerText = deliveries.filter(
      (d) => (d.status || "").toLowerCase() === "delivered"
    ).length;
  }
  if (delayedEl) {
    delayedEl.innerText = deliveries.filter(
      (d) => (d.status || "").toLowerCase() === "delayed"
    ).length;
  }
}

async function loadDriverFilter() {
  try {
    const res = await fetch(`${ADMIN_BASE_URL}/drivers?_t=${Date.now()}`);
    const result = await res.json();
    availableDrivers = Array.isArray(result) ? result : (result.data || []);

    const filterSelect = document.getElementById("driverFilter");
    if (filterSelect) {
      filterSelect.innerHTML = `<option value="All">All Drivers</option>`;
      availableDrivers.forEach((dr) => {
        filterSelect.innerHTML += `<option value="${dr.driver_name}">${dr.driver_name}</option>`;
      });
    }
  } catch (err) {
    console.error("Failed to load driver filter:", err);
  }
}

// --------------------------------------------------
// VIEW DELIVERY DETAILS
// --------------------------------------------------
window.viewDelivery = async function (deliveryID) {
  try {
    let d = deliveries.find((item) => item.delivery_id === deliveryID);

    const res = await fetch(`${ADMIN_DELIVERY_API}/${encodeURIComponent(deliveryID)}?_t=${Date.now()}`);
    if (res.ok) {
      const result = await res.json();
      if (result.success && result.data) d = result.data;
    }

    if (!d) return;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.innerText = val || "-";
    };

    setText("vDeliveryID", d.delivery_id);
    setText("vOrderID", d.order_id);
    setText("vCustomer", d.customer_name);
    setText("vDriver", d.driver_name);
    setText("vVehicle", d.vehicle_number);
    setText("vDate", d.delivery_date);
    setText("vTime", formatTime12h(d.delivery_time) || "Not Set");

    // Display formatted status with location if present (e.g. Reached (Bommanahalli))
    let statusText = d.status || "Pending";
    let locationText = d.current_location || "Not Available";

    if (d.current_location) {
      statusText = `${d.status} (${d.current_location})`;
    }
    setText("vStatus", statusText);
    setText("vLocation", locationText);

    const notesEl = document.getElementById("vNotes");
    if (notesEl) notesEl.value = d.notes || "No notes available.";

    const modal = document.getElementById("deliveryModal");
    if (modal) modal.style.display = "block";
  } catch (err) {
    console.error("Error viewing delivery:", err);
  }
};

window.closeModal = function () {
  const modal = document.getElementById("deliveryModal");
  if (modal) modal.style.display = "none";
};

// --------------------------------------------------
// UPDATE DELIVERY MODAL
// --------------------------------------------------
window.updateDelivery = async function (deliveryID) {
  try {
    // Ensure driver options are available
    if (!availableDrivers || availableDrivers.length === 0) {
      const dRes = await fetch(`${ADMIN_BASE_URL}/drivers?_t=${Date.now()}`);
      const dData = await dRes.json();
      availableDrivers = Array.isArray(dData) ? dData : (dData.data || []);
    }

    let d = deliveries.find((item) => item.delivery_id === deliveryID);

    try {
      const res = await fetch(`${ADMIN_DELIVERY_API}/${encodeURIComponent(deliveryID)}?_t=${Date.now()}`);
      if (res.ok) {
        const result = await res.json();
        if (result.success && result.data) d = result.data;
      }
    } catch (fetchErr) {
      console.warn("Using cached delivery for update:", fetchErr);
    }

    if (!d) {
      Swal.fire({
        icon: "error",
        title: "Not Found",
        text: `No details available for ${deliveryID}`,
      });
      return;
    }

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || "";
    };

    setVal("updateDeliveryID", d.delivery_id);
    setVal("vehicleNumber", d.vehicle_number && d.vehicle_number !== "-" ? d.vehicle_number : "");
    setVal("deliveryDate", d.delivery_date);
    setVal("deliveryTime", d.delivery_time);
    setVal("deliveryStatus", d.status || "Assigned");
    setVal("deliveryNotes", d.notes);

    const driverSelect = document.getElementById("driverName");
    if (driverSelect) {
      driverSelect.innerHTML = `<option value="">-- Select Driver --</option>`;
      availableDrivers.forEach((dr) => {
        const isSelected = String(dr.driver_id) === String(d.driver_id) || dr.driver_name === d.driver_name ? "selected" : "";
        driverSelect.innerHTML += `<option value="${dr.driver_id}" ${isSelected}>${dr.driver_name}</option>`;
      });
    }

    const modal = document.getElementById("updateModal");
    if (modal) modal.style.display = "block";
  } catch (err) {
    console.error("Error opening update modal:", err);
  }
};

window.closeUpdateModal = function () {
  const modal = document.getElementById("updateModal");
  if (modal) modal.style.display = "none";
};

// --------------------------------------------------
// SAVE UPDATES
// --------------------------------------------------
window.saveDelivery = async function () {
  const delivery_id = document.getElementById("updateDeliveryID")?.value;
  const driver_id = document.getElementById("driverName")?.value || null;
  const vehicle_number = document.getElementById("vehicleNumber")?.value.trim() || "";
  const delivery_date = document.getElementById("deliveryDate")?.value || null;
  const delivery_time = document.getElementById("deliveryTime")?.value || null;
  const status = document.getElementById("deliveryStatus")?.value || "Assigned";
  const notes = document.getElementById("deliveryNotes")?.value.trim() || "";

  if (!delivery_id) return;

  const payload = {
    driver_id: driver_id,
    vehicle_number: vehicle_number,
    delivery_date: delivery_date,
    delivery_time: delivery_time,
    status: status,
    notes: notes,
  };

  try {
    const res = await fetch(`${ADMIN_DELIVERY_API}/${delivery_id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await res.json();
    if (result.success) {
      window.closeUpdateModal();
      Swal.fire({
        icon: "success",
        title: "Updated!",
        text: "Delivery updated successfully.",
        timer: 1300,
        showConfirmButton: false,
      });
      await loadDeliveries();
    } else {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Failed to update delivery.",
      });
    }
  } catch (err) {
    console.error("Failed to save delivery:", err);
  }
};

// --------------------------------------------------
// CANCEL & DELETE HANDLERS
// --------------------------------------------------
window.cancelDelivery = function (deliveryID, orderID) {
  targetDeliveryId = deliveryID;
  targetDeliveryOrderId = orderID;

  const txt = document.getElementById("deleteDeliveryText");
  if (txt) txt.innerText = `Choose action for Delivery ${deliveryID} (${orderID}):`;

  const modal = document.getElementById("deleteDeliveryModal");
  if (modal) modal.style.display = "block";
};

window.closeDeliveryActionModal = function () {
  const modal = document.getElementById("deleteDeliveryModal");
  if (modal) modal.style.display = "none";
  targetDeliveryId = null;
  targetDeliveryOrderId = null;
};

window.confirmCancelDeliveryAndOrder = async function () {
  if (!targetDeliveryOrderId) return;
  const orderId = targetDeliveryOrderId;
  const deliveryId = targetDeliveryId;

  try {
    const res = await fetch(`${ADMIN_BASE_URL}/orders/cancel/${orderId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
    });
    const result = await res.json();

    if (result.success) {
      window.closeDeliveryActionModal();
      Swal.fire({
        icon: "info",
        title: "Cancelled",
        text: `Delivery ${deliveryId} and Order ${orderId} marked as Cancelled.`,
      });
      await loadDeliveries();
    } else {
      Swal.fire({ icon: "error", title: "Error", text: result.message });
    }
  } catch (err) {
    console.error("Failed to cancel delivery:", err);
  }
};

window.confirmPermanentDeleteDelivery = async function () {
  if (!targetDeliveryId) return;
  const deliveryId = targetDeliveryId;

  const confirmation = await Swal.fire({
    title: "Delete Delivery?",
    text: `Permanently remove Delivery ${deliveryId}? Order will revert to 'Pending'.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc3545",
    cancelButtonColor: "#6c757d",
    confirmButtonText: "Yes, Delete",
  });

  if (!confirmation.isConfirmed) return;

  try {
    const res = await fetch(`${ADMIN_DELIVERY_API}/${deliveryId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    const result = await res.json();

    if (result.success) {
      window.closeDeliveryActionModal();
      await Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: `Delivery ${deliveryId} deleted permanently.`,
        timer: 1300,
        showConfirmButton: false,
      });
      await loadDeliveries();
    } else {
      Swal.fire({ icon: "error", title: "Error", text: result.message });
    }
  } catch (err) {
    console.error("Failed to delete delivery:", err);
  }
};

// --------------------------------------------------
// SEARCH & FILTER LISTENERS
// --------------------------------------------------
function setupFilterListeners() {
  const searchInput = document.getElementById("searchInput");
  const statusFilter = document.getElementById("statusFilter");
  const driverFilter = document.getElementById("driverFilter");

  if (searchInput) {
    searchInput.addEventListener("keyup", function () {
      const filter = this.value.toLowerCase().trim();
      displayDeliveries(
        deliveries.filter(
          (d) =>
            (d.delivery_id && d.delivery_id.toLowerCase().includes(filter)) ||
            (d.order_id && d.order_id.toLowerCase().includes(filter)) ||
            (d.customer_name && d.customer_name.toLowerCase().includes(filter)) ||
            (d.driver_name && d.driver_name.toLowerCase().includes(filter)) ||
            (d.vehicle_number && d.vehicle_number.toLowerCase().includes(filter))
        )
      );
    });
  }

  if (statusFilter) {
    statusFilter.addEventListener("change", function () {
      const val = this.value;
      if (!val || val === "All Status") {
        displayDeliveries(deliveries);
        return;
      }
      displayDeliveries(
        deliveries.filter((d) => (d.status || "").toLowerCase() === val.toLowerCase())
      );
    });
  }

  if (driverFilter) {
    driverFilter.addEventListener("change", function () {
      const val = this.value;
      if (!val || val === "All Drivers" || val === "All") {
        displayDeliveries(deliveries);
        return;
      }
      displayDeliveries(deliveries.filter((d) => d.driver_name === val));
    });
  }

  window.addEventListener("click", (event) => {
    const viewModal = document.getElementById("deliveryModal");
    const updateModal = document.getElementById("updateModal");
    const delivActionModal = document.getElementById("deleteDeliveryModal");

    if (event.target === viewModal) window.closeModal();
    if (event.target === updateModal) window.closeUpdateModal();
    if (event.target === delivActionModal) window.closeDeliveryActionModal();
  });
}