const INVENTORY_API = "http://127.0.0.1:5001/api/inventory";

let inventoryItems = [];

// =====================================================
// INITIAL LOAD
// =====================================================
document.addEventListener("DOMContentLoaded", () => {
  loadInventory();
  loadInventorySummary();

  const searchInput = document.getElementById("searchInventory");
  if (searchInput) {
    searchInput.addEventListener("input", filterInventory);
  }
});

// =====================================================
// LOAD SUMMARY CARDS
// =====================================================
async function loadInventorySummary() {
  try {
    const res = await fetch(`${INVENTORY_API}/summary?_t=${Date.now()}`);
    const result = await res.json();

    if (result.success && result.data) {
      const d = result.data;
      if (document.getElementById("cardTotalQty"))
        document.getElementById("cardTotalQty").innerText = Number(
          d.total_quantity,
        ).toLocaleString("en-IN");
      if (document.getElementById("cardLowStock"))
        document.getElementById("cardLowStock").innerText = d.low_stock_alerts;
      if (document.getElementById("cardReorder"))
        document.getElementById("cardReorder").innerText = d.reorder_required;
      if (document.getElementById("cardHealth"))
        document.getElementById("cardHealth").innerText = d.inventory_health;
    }
  } catch (err) {
    console.error("Summary loading error:", err);
  }
}

// =====================================================
// LOAD INVENTORY ITEMS FROM DATABASE
// =====================================================
async function loadInventory() {
  const tbody = document.getElementById("inventoryTableBody");
  tbody.innerHTML = `
    <tr>
      <td colspan="7" style="text-align:center; padding: 25px; color: #64748b;">
        <i class="fa-solid fa-spinner fa-spin"></i> Loading live inventory data...
      </td>
    </tr>
  `;

  try {
    const res = await fetch(`${INVENTORY_API}/?_t=${Date.now()}`);
    const result = await res.json();

    if (!result.success) {
      throw new Error(result.message || "Failed to load inventory");
    }

    inventoryItems = result.data || [];
    displayInventory(inventoryItems);
  } catch (err) {
    console.error("Inventory loading error:", err);
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding: 20px; color: #dc2626;">
          <i class="fa-solid fa-triangle-exclamation"></i> Unable to connect to inventory database.
        </td>
      </tr>
    `;
  }
}

// =====================================================
// DISPLAY INVENTORY TABLE ROWS
// =====================================================
function displayInventory(items) {
  const tbody = document.getElementById("inventoryTableBody");
  tbody.innerHTML = "";

  if (!items || items.length === 0) {
    tbody.innerHTML = `
      <tr>
        // Replace line 85 in inventory-management.js with this:
<td>${
      item.last_updated || item.updated_at
        ? String(item.last_updated || item.updated_at)
            .substring(0, 16)
            .replace("T", " ")
        : "-"
    }</td>
      </tr>
    `;
    return;
  }

  items.forEach((item) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td><strong>${item.product_id}</strong></td>
      <td><strong>${item.product_name || "Item"}</strong></td>
      <td>${Number(item.current_stock || 0).toLocaleString("en-IN")} <small style="color: #64748b;">(${item.unit || "Units"})</small></td>
      <td>${Number(item.reorder_level || 0).toLocaleString("en-IN")}</td>
      <td>${item.last_updated ? String(item.last_updated).substring(0, 16).replace("T", " ") : "-"}</td>
      <td class="${item.status_class}">
        ${item.status}
      </td>
      <td>
        <div class="action-btn-group">
          <button 
            class="action-btn btn-blue" 
            title="View Details" 
            onclick="viewInventoryItem('${item.product_id}')"
          >
            <i class="fa-solid fa-eye"></i>
          </button>
          <button 
            class="action-btn btn-amber" 
            title="Update Stock" 
            onclick="openUpdateStockModal('${item.product_id}')"
          >
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(row);
  });
}

// =====================================================
// VIEW INVENTORY MODAL
// =====================================================
function viewInventoryItem(productID) {
  const item = inventoryItems.find(
    (i) => String(i.product_id) === String(productID),
  );
  if (!item) return;

  Swal.fire({
    title: `${item.product_name} (${item.product_id})`,
    html: `
      <div style="text-align: left; font-size: 14.5px; line-height: 2;">
        <p><strong>Product ID:</strong> ${item.product_id}</p>
        <p><strong>Current Stock:</strong> ${item.current_stock} ${item.unit || "Units"}</p>
        <p><strong>Reorder Threshold:</strong> ${item.reorder_level} ${item.unit || "Units"}</p>
        <p><strong>Health Status:</strong> <span style="font-weight:bold; color:${item.status === "Healthy" ? "#16a34a" : "#dc2626"}">${item.status}</span></p>
        <p><strong>Last Updated:</strong> ${item.last_updated || "-"}</p>
      </div>
    `,
    icon: "info",
    confirmButtonColor: "#143A73",
    confirmButtonText: "Close",
  });
}

// =====================================================
// UPDATE STOCK MODAL & DATABASE SAVE
// =====================================================
function openUpdateStockModal(productID) {
  const item = inventoryItems.find(
    (i) => String(i.product_id) === String(productID),
  );
  if (!item) return;

  document.getElementById("updateStockID").value = item.product_id;
  document.getElementById("updateProductName").value = item.product_name;
  document.getElementById("updateCurrentStock").value = item.current_stock;
  document.getElementById("updateReorderLevel").value = item.reorder_level;

  document.getElementById("updateStockModal").style.display = "block";
}

function closeUpdateStockModal() {
  const modal = document.getElementById("updateStockModal");
  if (modal) modal.style.display = "none";
}

async function saveStockUpdate() {
  const productID = document.getElementById("updateStockID").value;
  const newStock = document.getElementById("updateCurrentStock").value;
  const newReorder = document.getElementById("updateReorderLevel").value;

  if (newStock === "" || isNaN(newStock)) {
    Swal.fire({
      icon: "warning",
      title: "Invalid Input",
      text: "Please provide a valid numeric stock quantity.",
      confirmButtonColor: "#143A73",
    });
    return;
  }

  try {
    const res = await fetch(`${INVENTORY_API}/${productID}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_stock: parseInt(newStock, 10),
        reorder_level: parseInt(newReorder, 10),
      }),
    });
    const result = await res.json();

    if (result.success) {
      closeUpdateStockModal();
      await Swal.fire({
        icon: "success",
        title: "Stock Updated!",
        text: `Inventory levels for ${productID} have been updated.`,
        timer: 1300,
        showConfirmButton: false,
      });
      await loadInventory();
      await loadInventorySummary();
    } else {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Unable to update stock levels.",
        confirmButtonColor: "#143A73",
      });
    }
  } catch (err) {
    console.error("Save stock error:", err);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Unable to reach server to update inventory.",
      confirmButtonColor: "#143A73",
    });
  }
}

// =====================================================
// FILTER & SEARCH
// =====================================================
function filterInventory() {
  const searchEl = document.getElementById("searchInventory");
  const keyword = searchEl ? searchEl.value.toLowerCase().trim() : "";

  const filtered = inventoryItems.filter((i) => {
    const name = String(i.product_name || "").toLowerCase();
    const id = String(i.product_id || "").toLowerCase();
    return name.includes(keyword) || id.includes(keyword);
  });

  displayInventory(filtered);
}

// =====================================================
// EXPORT REPORT (CSV)
// =====================================================
function exportCSV() {
  if (!inventoryItems || inventoryItems.length === 0) {
    Swal.fire({
      icon: "info",
      title: "No Data",
      text: "No inventory rows to export.",
      confirmButtonColor: "#143A73",
    });
    return;
  }

  let csvContent =
    "data:text/csv;charset=utf-8,Product ID,Product Name,Current Stock,Unit,Reorder Level,Status,Last Updated\n";

  inventoryItems.forEach((i) => {
    const row = [
      `"${i.product_id}"`,
      `"${i.product_name}"`,
      i.current_stock,
      `"${i.unit || ""}"`,
      i.reorder_level,
      `"${i.status}"`,
      `"${i.last_updated || ""}"`,
    ];
    csvContent += row.join(",") + "\n";
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute(
    "download",
    `Inventory_Report_${new Date().toISOString().slice(0, 10)}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Close modal when clicking outside
window.onclick = function (event) {
  const modal = document.getElementById("updateStockModal");
  if (modal && event.target === modal) {
    closeUpdateStockModal();
  }
};
