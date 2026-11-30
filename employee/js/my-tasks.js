const BASE_URL = "http://127.0.0.1:5001/api";
const TASKS_API = `${BASE_URL}/employee/tasks`;
const DRIVERS_API = `${BASE_URL}/drivers`;

let orders = [];
let driversList = [];

// Helper: Strip units/quantities and display only clean material names
function extractMaterialNames(rawString) {
  if (!rawString || rawString === "-") return "-";
  return rawString
    .split(",")
    .map((item) => item.trim().replace(/\s*\(\d+(?:\.\d+)?\s*[a-zA-Z]+\)\s*$/, "").trim())
    .filter(Boolean)
    .join(", ");
}

async function loadTasks() {
  try {
    const res = await fetch(`${TASKS_API}?_t=${Date.now()}`);
    const result = await res.json();
    orders = result.data || [];
    display(orders);
  } catch (err) {
    console.error("Tasks fetch error:", err);
  }
}

function display(data) {
  const body = document.getElementById("taskTableBody");
  body.innerHTML = "";

  if (!data || data.length === 0) {
    body.innerHTML = `<tr><td colspan="9" style="text-align:center; padding: 20px;">No tasks found.</td></tr>`;
    return;
  }

  data.forEach((o) => {
    const cleanMaterials = extractMaterialNames(o.materials);

    // Map order status to in-transit, delivered, or pending
    let displayStatus = o.status || "Pending";
    if (displayStatus.toLowerCase() === "confirmed") {
      displayStatus = "In-Transit";
    }

    const orderStatusClass = displayStatus.toLowerCase().replace(/\s+/g, "-");
    
    // Driver Status styling
    const drStatus = o.driver_status || "Unassigned";
    const drStatusClass = drStatus.toLowerCase().replace(/\s+/g, "-");

    body.innerHTML += `
      <tr>
        <td><strong>${o.order_id}</strong></td>
        <td>${o.customer_name}</td>
        <td>${o.phone || "-"}</td>
        <td style="text-align: left; max-width: 250px;">${cleanMaterials}</td>
        <td>₹${parseFloat(o.total_amount || 0).toLocaleString("en-IN")}</td>
        <td>${o.driver_name || "Not Assigned"}</td>
        <td>
          <span class="badge ${drStatusClass}">
            ${drStatus}
          </span>
        </td>
        <td>
          <span class="status ${orderStatusClass}">
            ${displayStatus}
          </span>
        </td>
        <td>
          <button class="edit" onclick="openEdit('${o.order_id}')">
            Edit
          </button>
        </td>
      </tr>
    `;
  });
}

async function openEdit(id) {
  const modal = document.getElementById("editModal");
  modal.style.display = "block";
  document.getElementById("orderID").value = id;

  const currentOrder = orders.find((o) => o.order_id === id);
  if (currentOrder && currentOrder.delivery_date) {
    document.getElementById("deliveryDate").value = currentOrder.delivery_date;
  } else {
    document.getElementById("deliveryDate").value = "";
  }

  try {
    const res = await fetch(`${DRIVERS_API}?_t=${Date.now()}`);
    const result = await res.json();
    driversList = result.data || [];

    const select = document.getElementById("driverSelect");
    select.innerHTML = '<option value="">-- Select Driver --</option>';

    driversList.forEach((d) => {
      const isSelected = currentOrder && currentOrder.driver_id === d.driver_id ? "selected" : "";
      const leaveTag = d.status === "On Leave" ? " (On Leave)" : "";
      select.innerHTML += `
        <option value="${d.driver_id}" data-status="${d.status}" ${isSelected}>
          ${d.driver_name}${leaveTag}
        </option>
      `;
    });

    onDriverSelectionChange();
  } catch (err) {
    console.error("Failed to load drivers:", err);
  }
}

function onDriverSelectionChange() {
  const driverSelect = document.getElementById("driverSelect");
  const selectedOpt = driverSelect.options[driverSelect.selectedIndex];
  const statusSelect = document.getElementById("driverStatusSelect");

  if (selectedOpt && selectedOpt.dataset.status) {
    statusSelect.value = selectedOpt.dataset.status;
    statusSelect.disabled = false;
  } else {
    statusSelect.disabled = true;
  }
}

async function saveTask() {
  const id = document.getElementById("orderID").value;
  const driverId = document.getElementById("driverSelect").value;
  const deliveryDate = document.getElementById("deliveryDate").value;
  const driverStatus = document.getElementById("driverStatusSelect").value;

  try {
    // 1. Assign driver and delivery date to order
    await fetch(`${BASE_URL}/orders/assign/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        driver_id: driverId || null,
        delivery_date: deliveryDate || null,
      }),
    });

    // 2. Update driver status (Active vs On Leave) if driver selected
    if (driverId) {
      await fetch(`http://127.0.0.1:5001/api/employee/tasks/driver-status/${driverId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: driverStatus }),
      });
    }

    if (window.Swal) {
      Swal.fire({
        icon: "success",
        title: "Saved!",
        text: "Task and driver status updated successfully.",
        timer: 1200,
        showConfirmButton: false,
      });
    }

    closeEdit();
    loadTasks();
  } catch (err) {
    console.error("Save error:", err);
  }
}

function closeEdit() {
  document.getElementById("editModal").style.display = "none";
}

const searchInput = document.getElementById("searchInput");
if (searchInput) {
  searchInput.onkeyup = () => {
    const s = searchInput.value.toLowerCase().trim();
    display(
      orders.filter(
        (o) =>
          (o.order_id && o.order_id.toLowerCase().includes(s)) ||
          (o.customer_name && o.customer_name.toLowerCase().includes(s)) ||
          (o.driver_name && o.driver_name.toLowerCase().includes(s)) ||
          (o.driver_status && o.driver_status.toLowerCase().includes(s))
      )
    );
  };
}

const statusFilter = document.getElementById("statusFilter");
if (statusFilter) {
  statusFilter.onchange = () => {
    const val = statusFilter.value;
    if (val === "All") return display(orders);
    display(orders.filter((o) => (o.status || "").toLowerCase() === val.toLowerCase()));
  };
}

window.onclick = (e) => {
  const modal = document.getElementById("editModal");
  if (e.target === modal) closeEdit();
};

loadTasks();