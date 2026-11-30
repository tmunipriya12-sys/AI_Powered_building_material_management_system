const API = "http://127.0.0.1:5001/api/deliveries";
let deliveries = [];

async function loadDeliveries() {
  const tbody = document.getElementById("deliveryTableBody");
  if (tbody) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 20px;">Loading deliveries...</td></tr>`;
  }

  try {
    const res = await fetch(`${API}/employee?_t=${Date.now()}`);
    const result = await res.json();

    if (!result.success || !result.data || result.data.length === 0) {
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 20px; color:#666;">No deliveries found.</td></tr>`;
      }
      return;
    }

    deliveries = result.data;
    display(deliveries);
  } catch (err) {
    console.error("Deliveries fetch error:", err);
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:red; padding: 20px;">Failed to connect to backend server.</td></tr>`;
    }
  }
}
function display(data) {
  const tbody = document.getElementById("deliveryTableBody");
  if (!tbody) return;

  tbody.innerHTML = "";

  data.forEach((d) => {
    // Show 'In-Transit' for active items, else Delivered or Pending
    const statusText = d.status || "In-Transit";
    const cls = statusText.toLowerCase().replace(/[\s-]+/g, "");

    // Include checkpoint location subtitle if available
    const locationSubtitle = d.current_location 
      ? `<br><small style="color: #64748b; font-weight: 500;"><i class="fa-solid fa-location-dot"></i> ${d.raw_status || 'Reached'}: ${d.current_location}</small>` 
      : "";

    tbody.innerHTML += `
      <tr>
        <td><strong>${d.delivery_id}</strong></td>
        <td>${d.customer_name}</td>
        <td>${d.address} ${locationSubtitle}</td>
        <td>${d.driver_name}</td>
        <td>
          <span class="status ${cls}">
            ${statusText}
          </span>
        </td>
        <td>
          <a class="view" href="delivery-details.html?id=${d.delivery_id}">
            <i class="fa-solid fa-eye"></i>
          </a>
        </td>
      </tr>
    `;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const searchInput = document.getElementById("searchInput") || document.querySelector("input[type='text']");
  const statusFilter = document.getElementById("statusFilter") || document.querySelector("select");

  if (searchInput) {
    searchInput.addEventListener("keyup", () => {
      const s = searchInput.value.toLowerCase().trim();
      display(
        deliveries.filter(
          (d) =>
            (d.delivery_id && d.delivery_id.toLowerCase().includes(s)) ||
            (d.customer_name && d.customer_name.toLowerCase().includes(s)) ||
            (d.driver_name && d.driver_name.toLowerCase().includes(s))
        )
      );
    });
  }

  if (statusFilter) {
    statusFilter.addEventListener("change", () => {
      const f = statusFilter.value;
      if (!f || f === "All") {
        display(deliveries);
        return;
      }
      display(deliveries.filter((d) => d.status === f));
    });
  }

  loadDeliveries();
});