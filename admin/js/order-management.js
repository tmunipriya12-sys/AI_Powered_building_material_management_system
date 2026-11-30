const BASE_URL = "http://127.0.0.1:5001/api";
const API = `${BASE_URL}/orders`;

let orders = [];
let availableProducts = [];
let availableCustomers = [];
let availableDrivers = [];
let selectedOrder = "";
let targetOrderId = null;

// Helper to extract only unique material names for the main table
function formatMaterialsOnly(materialsStr) {
  if (!materialsStr) return "-";
  const items = materialsStr
    .split(",")
    .map((item) => item.replace(/\s*\(.*?\)/g, "").trim())
    .filter(Boolean);
  return [...new Set(items)].join(", ");
}

// Helper to format materials line by line for the view modal
function formatMaterialsList(materialsStr) {
  if (!materialsStr) return "<i>No materials listed</i>";

  const items = materialsStr.split(",").map((i) => i.trim());
  let html = `<ul style="margin: 8px 0 12px 25px; list-style-type: disc;">`;

  items.forEach((item) => {
    const lastOpenParen = item.lastIndexOf("(");
    const lastCloseParen = item.lastIndexOf(")");

    if (lastOpenParen !== -1 && lastCloseParen !== -1) {
      const name = item.substring(0, lastOpenParen).trim();
      const qtyUnit = item.substring(lastOpenParen + 1, lastCloseParen).trim();
      html += `<li><b>${name}</b> : ${qtyUnit}</li>`;
    } else {
      html += `<li>${item}</li>`;
    }
  });

  html += `</ul>`;
  return html;
}

async function loadOrders() {
  try {
    const res = await fetch(API);
    const result = await res.json();
    orders = result.data || [];
    displayOrders(orders);
    updateCards();
  } catch (error) {
    console.error("Failed to load orders:", error);
  }
}

function displayOrders(data) {
  const tbody = document.getElementById("orderTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  if (data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9">No orders found.</td></tr>`;
    return;
  }

  data.forEach((o) => {
    // 1. Fallback to 'Pending' if o.status is null/empty/undefined
    const rawStatus = (o.status && o.status.toString().trim() !== "") 
      ? o.status.toString().trim() 
      : "Pending";

    // 2. Normalize class name to lowercase without spaces or hyphens (e.g., 'intransit', 'pending')
    const statusClass = rawStatus.toLowerCase().replace(/[\s-]+/g, "");
    const materialsNamesOnly = formatMaterialsOnly(o.materials);

    tbody.innerHTML += `
      <tr>
        <td><strong>${o.order_id}</strong></td>
        <td>${o.customer_name}</td>
        <td>${materialsNamesOnly}</td>
        <td style="white-space: nowrap;">₹${Number(o.total_amount).toLocaleString("en-IN")}</td>
        <td style="white-space: nowrap;">${o.order_date || "-"}</td>
        <td style="white-space: nowrap;">${o.delivery_date ?? "-"}</td>
        <td><span class="status ${statusClass}">${rawStatus}</span></td>
        <td>${o.driver}</td>
        <td>
          <div class="action-buttons-group">
            <button class="view" title="View Order" onclick="viewOrder('${o.order_id}')">
              <i class="fa-solid fa-eye"></i>
            </button>
            <button class="assign" title="Assign Driver" onclick="assignDriver('${o.order_id}')">
              <i class="fa-solid fa-truck"></i>
            </button>
            <button class="delete" title="Manage / Cancel Order" onclick="cancelOrder('${o.order_id}')">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  });
} // <-- This closing bracket was missing

function updateCards() {
  const total = document.getElementById("totalOrders");
  const pending = document.getElementById("pendingOrders");
  const delivered = document.getElementById("deliveredOrders");
  const cancelled = document.getElementById("cancelledOrders");

  if (total) total.innerText = orders.length;
  if (pending) pending.innerText = orders.filter((o) => o.status === "Pending").length;
  if (delivered) delivered.innerText = orders.filter((o) => o.status === "Delivered").length;
  if (cancelled) cancelled.innerText = orders.filter((o) => o.status === "Cancelled").length;
}

// -------------------------------------------------------------
// ADD MANUAL ORDER MODAL LOGIC
// -------------------------------------------------------------
async function openCreateOrderModal() {
  document.getElementById("createOrderModal").style.display = "block";
  document.getElementById("orderDateInput").value = new Date()
    .toISOString()
    .split("T")[0];
  document.getElementById("orderCustomerInput").value = "";
  document.getElementById("selectedCustomerId").value = "";
  document.getElementById("orderDeliveryDateInput").value = "";
  document.getElementById("productRowsContainer").innerHTML = "";

  await Promise.all([
    loadCustomersDatalist(),
    loadProductsList(),
    loadDriversDropdown(),
  ]);
  addProductRow();
}

function closeCreateOrderModal() {
  document.getElementById("createOrderModal").style.display = "none";
}

async function loadCustomersDatalist() {
  try {
    const res = await fetch(`${BASE_URL}/customers`);
    const result = await res.json();
    availableCustomers = result.data || result;
    const datalist = document.getElementById("customerDatalist");
    datalist.innerHTML = "";

    availableCustomers.forEach((c) => {
      const customerPhone = c.phone_number || c.phone || c.contact || "";
      const phoneDisplay = customerPhone ? customerPhone : "N/A";

      datalist.innerHTML += `
        <option 
          data-id="${c.customer_id}" 
          data-phone="${customerPhone}" 
          value="${c.customer_name} (Phone: ${phoneDisplay})">
        </option>`;
    });
  } catch (err) {
    console.error("Failed to load customers datalist:", err);
  }
}

function handleCustomerSelection() {
  const inputVal = document.getElementById("orderCustomerInput").value.trim();
  const datalist = document.getElementById("customerDatalist");
  const hiddenId = document.getElementById("selectedCustomerId");
  const phoneInput = document.getElementById("orderCustomerPhone");

  hiddenId.value = "";

  const options = datalist.querySelectorAll("option");
  for (let opt of options) {
    if (opt.value === inputVal) {
      hiddenId.value = opt.getAttribute("data-id");
      phoneInput.value = opt.getAttribute("data-phone") || "";
      break;
    }
  }
}

async function loadProductsList() {
  try {
    const res = await fetch(`${BASE_URL}/products`);
    const result = await res.json();
    availableProducts = result.data || result;
  } catch (err) {
    console.error("Failed to load products:", err);
  }
}

async function loadDriversDropdown() {
  try {
    const res = await fetch(`${BASE_URL}/drivers`);
    const result = await res.json();
    availableDrivers = result.data || result;
    const select = document.getElementById("orderDriverSelect");
    select.innerHTML = '<option value="">-- Assign Later --</option>';
    availableDrivers.forEach((d) => {
      select.innerHTML += `<option value="${d.driver_id}">${d.driver_name}</option>`;
    });
  } catch (err) {
    console.error("Failed to load drivers:", err);
  }
}

function addProductRow() {
  const container = document.getElementById("productRowsContainer");
  const rowId = `row_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;

  let options = `<option value="" data-price="0" data-unit="">-- Select Material --</option>`;
  availableProducts.forEach((p) => {
    options += `<option value="${p.product_id}" data-name="${p.product_name}" data-price="${p.price_per_unit}" data-unit="${p.unit}">
      ${p.product_name} (₹${p.price_per_unit} / ${p.unit})
    </option>`;
  });

  const row = document.createElement("div");
  row.className = "product-input-row";
  row.id = rowId;
  row.innerHTML = `
    <select class="prod-select" onchange="calculateGrandTotal()">${options}</select>
    <input type="number" class="prod-qty" min="1" value="1" placeholder="Units" oninput="calculateGrandTotal()" />
    <span class="prod-subtotal">₹0.00</span>
    <button type="button" class="remove-row-btn" onclick="removeProductRow('${rowId}')">&times;</button>
  `;
  container.appendChild(row);
  calculateGrandTotal();
}

function removeProductRow(rowId) {
  const row = document.getElementById(rowId);
  if (row) row.remove();
  calculateGrandTotal();
}

function calculateGrandTotal() {
  const rows = document.querySelectorAll(".product-input-row");
  let grandTotal = 0;

  rows.forEach((row) => {
    const select = row.querySelector(".prod-select");
    const qtyInput = row.querySelector(".prod-qty");
    const subtotalSpan = row.querySelector(".prod-subtotal");

    const selectedOption = select.options[select.selectedIndex];
    const price = parseFloat(selectedOption?.dataset?.price || 0);
    const qty = parseFloat(qtyInput.value || 0);

    const subtotal = price * qty;
    grandTotal += subtotal;
    subtotalSpan.innerText = `₹${subtotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
  });

  const totalEl = document.getElementById("displayGrandTotal");
  if (totalEl) {
    totalEl.innerText = grandTotal.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return grandTotal;
}

async function submitCreateOrder() {
  const rawCustomerName = document.getElementById("orderCustomerInput").value.trim();
  const customer_id = document.getElementById("selectedCustomerId").value;
  const customer_phone = document.getElementById("orderCustomerPhone").value.trim();
  const order_date = document.getElementById("orderDateInput").value;
  const delivery_date = document.getElementById("orderDeliveryDateInput").value;
  const driver_id = document.getElementById("orderDriverSelect").value;

  if (!rawCustomerName) {
    Swal.fire({
      icon: "warning",
      title: "Missing Field",
      text: "Please enter or select a customer name.",
      confirmButtonColor: "#143A73",
    });
    return;
  }
  if (!order_date) {
    Swal.fire({
      icon: "warning",
      title: "Missing Field",
      text: "Please select an order date.",
      confirmButtonColor: "#143A73",
    });
    return;
  }

  const cleanName = rawCustomerName.split(" (Phone:")[0].trim();
  const rows = document.querySelectorAll(".product-input-row");
  const materialList = [];
  let total_amount = 0;

  rows.forEach((row) => {
    const select = row.querySelector(".prod-select");
    const qty = row.querySelector(".prod-qty").value;
    const selectedOption = select.options[select.selectedIndex];

    if (select.value && qty > 0) {
      const name = selectedOption.dataset.name;
      const unit = selectedOption.dataset.unit;
      const price = parseFloat(selectedOption.dataset.price);
      materialList.push(`${name} (${qty} ${unit})`);
      total_amount += price * parseFloat(qty);
    }
  });

  if (materialList.length === 0) {
    Swal.fire({
      icon: "warning",
      title: "No Materials Selected",
      text: "Please select at least one material and quantity.",
      confirmButtonColor: "#143A73",
    });
    return;
  }

  const payload = {
    customer_id: customer_id ? parseInt(customer_id) : null,
    customer_name: cleanName,
    customer_phone: customer_phone,
    materials: materialList.join(", "),
    total_amount,
    order_date,
    delivery_date: delivery_date || null,
    driver_id: driver_id || null,
  };

  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await res.json();
    if (result.success) {
      Swal.fire({
        icon: "success",
        title: "Order Created!",
        text: `Order ${result.order_id} created successfully!`,
        confirmButtonColor: "#198754",
      });
      closeCreateOrderModal();
      await loadOrders();
    } else {
      Swal.fire({
        icon: "error",
        title: "Order Failed",
        text: result.message || "Failed to create order.",
        confirmButtonColor: "#dc3545",
      });
    }
  } catch (err) {
    console.error("Failed to save order:", err);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Server error occurred while saving the order.",
      confirmButtonColor: "#dc3545",
    });
  }
}

// -------------------------------------------------------------
// VIEW & ASSIGN DRIVER MODAL (WITH UNASSIGN SUPPORT)
// -------------------------------------------------------------
async function viewOrder(id) {
  const res = await fetch(`${API}/${id}`);
  const result = await res.json();
  const o = result.data;

  const materialsHtml = formatMaterialsList(o.materials);
  const isCancelled = o.status === "Cancelled";

  document.getElementById("orderModal").style.display = "block";
  document.querySelector("#orderModal .modal-content").innerHTML = `
    <span class="close" onclick="closeModal()">&times;</span>
    <h2>Order Details</h2>
    <hr>
    <p><b>Order ID:</b> ${o.order_id}</p>
    <p><b>Customer:</b> ${o.customer_name}</p>
    <p><b>Phone:</b> ${o.phone_number}</p>
    <p><b>City/Address:</b> ${o.city}</p>
    <p style="margin-bottom: 4px;"><b>Materials:</b></p>
    ${materialsHtml}
    <p><b>Total:</b> ₹${Number(o.total_amount).toLocaleString("en-IN")}</p>
    <p><b>Status:</b> <span class="status ${o.status.toLowerCase()}">${o.status}</span></p>
    ${isCancelled ? `<p style="color: #dc3545;"><b>Cancelled On:</b> ${o.delivery_date || "N/A"}</p>` : `<p><b>Delivery Date:</b> ${o.delivery_date || "Not Scheduled"}</p>`}
    <p><b>Driver:</b> ${o.driver}</p>
  `;
}

function closeModal() {
  document.getElementById("orderModal").style.display = "none";
}

async function assignDriver(id) {
  selectedOrder = id;
  document.getElementById("assignModal").style.display = "block";

  const orderRes = await fetch(`${API}/${id}`);
  const orderJson = await orderRes.json();
  const currentOrder = orderJson.data;

  const res = await fetch(`${BASE_URL}/drivers`);
  const drivers = await res.json();
  const select = document.getElementById("driverSelect");

  select.innerHTML =
    '<option value="">-- None (Unassign / Revert to Pending) --</option>';

  (drivers.data || drivers).forEach((d) => {
    const isSelected = currentOrder.driver_id === d.driver_id ? "selected" : "";
    select.innerHTML += `<option value="${d.driver_id}" ${isSelected}>${d.driver_name}</option>`;
  });

  document.getElementById("deliveryDate").value =
    currentOrder.delivery_date || "";
}

function closeAssign() {
  document.getElementById("assignModal").style.display = "none";
}

async function saveAssignment() {
  const driverID = document.getElementById("driverSelect").value;
  const deliveryDate = document.getElementById("deliveryDate").value;

  if (driverID !== "" && deliveryDate === "") {
    Swal.fire({
      icon: "warning",
      title: "Delivery Date Required",
      text: "Please select a delivery date for the assigned driver.",
      confirmButtonColor: "#143A73",
    });
    return;
  }

  try {
    const response = await fetch(`${API}/assign/${selectedOrder}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        driver_id: driverID || null,
        delivery_date: deliveryDate || null,
      }),
    });

    const result = await response.json();

    if (result.success) {
      Swal.fire({
        icon: "success",
        title: "Assignment Updated",
        text: result.message,
        confirmButtonColor: "#198754",
      });
      closeAssign();
      await loadOrders();
    } else {
      Swal.fire({
        icon: "error",
        title: "Assignment Failed",
        text: result.message || "Failed to update assignment.",
        confirmButtonColor: "#dc3545",
      });
    }
  } catch (error) {
    console.error("Failed to update driver assignment:", error);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Server error updating driver assignment.",
      confirmButtonColor: "#dc3545",
    });
  }
}

// -------------------------------------------------------------
// CANCEL & DELETE DIALOGS
// -------------------------------------------------------------
function cancelOrder(id) {
  targetOrderId = id;
  document.getElementById("deleteActionText").innerText =
    `Choose action for Order ${id}:`;
  document.getElementById("deleteActionModal").style.display = "block";
}

function closeDeleteActionModal() {
  document.getElementById("deleteActionModal").style.display = "none";
  targetOrderId = null;
}

async function confirmCancelOrderOnly() {
  if (!targetOrderId) return;
  const orderIdToCancel = targetOrderId;

  try {
    const res = await fetch(`${API}/cancel/${orderIdToCancel}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
    });
    const result = await res.json();

    if (result.success) {
      closeDeleteActionModal();
      Swal.fire({
        icon: "info",
        title: "Order Cancelled",
        text: `Order ${orderIdToCancel} marked as Cancelled.`,
        confirmButtonColor: "#143A73",
      });
      await loadOrders();
    } else {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: result.message,
        confirmButtonColor: "#dc3545",
      });
    }
  } catch (err) {
    console.error("Error cancelling order:", err);
  }
}

async function confirmPermanentDeleteOrder() {
  if (!targetOrderId) return;

  const result = await Swal.fire({
    title: "Delete Order Permanently?",
    text: `Are you sure you want to permanently erase Order ${targetOrderId}? This cannot be undone.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc3545",
    cancelButtonColor: "#6c757d",
    confirmButtonText: "Yes, Delete Permanently",
    cancelButtonText: "Cancel",
  });

  if (!result.isConfirmed) return;

  try {
    const res = await fetch(`${API}/${targetOrderId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    const resData = await res.json();

    if (resData.success) {
      closeDeleteActionModal();
      await Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: `Order ${targetOrderId} and linked records were permanently erased.`,
        confirmButtonColor: "#198754",
      });
      await loadOrders();
    } else {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: resData.message,
        confirmButtonColor: "#dc3545",
      });
    }
  } catch (err) {
    console.error("Error deleting order permanently:", err);
  }
}

// -------------------------------------------------------------
// FILTER & SEARCH HANDLERS
// -------------------------------------------------------------
document.getElementById("searchInput").addEventListener("keyup", () => {
  const s = document.getElementById("searchInput").value.toLowerCase();
  displayOrders(
    orders.filter(
      (o) =>
        o.order_id.toLowerCase().includes(s) ||
        o.customer_name.toLowerCase().includes(s) ||
        (o.materials && o.materials.toLowerCase().includes(s)),
    ),
  );
});

document.getElementById("statusFilter").addEventListener("change", () => {
  const f = document.getElementById("statusFilter").value;
  if (f === "All Orders") return displayOrders(orders);
  displayOrders(orders.filter((o) => o.status === f));
});

window.onclick = (e) => {
  if (e.target === document.getElementById("orderModal")) closeModal();
  if (e.target === document.getElementById("assignModal")) closeAssign();
  if (e.target === document.getElementById("createOrderModal"))
    closeCreateOrderModal();
  if (e.target === document.getElementById("deleteActionModal"))
    closeDeleteActionModal();
};

loadOrders();