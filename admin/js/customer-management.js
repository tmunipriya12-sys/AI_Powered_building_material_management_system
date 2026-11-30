const API_URL = "http://127.0.0.1:5001/api/customers";

let customers = [];

// =====================================================
// LOAD CUSTOMERS
// =====================================================
async function loadCustomers() {
  const tableBody = document.getElementById("customerTableBody");

  try {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 25px; color: #64748b;">
          <i class="fa-solid fa-spinner fa-spin" style="margin-right: 8px; color: #0b2c6a;"></i>
          Loading customers...
        </td>
      </tr>
    `;

    const response = await fetch(API_URL + "/?_t=" + Date.now());
    const result = await response.json();

    if (!result.success) {
      throw new Error(result.message || "Unable to load customers");
    }

    customers = result.data || [];

    // Total customers = historical + registered
    const totalElem = document.getElementById("totalCustomers");
    if (totalElem) {
      totalElem.innerText = customers.length;
    }

    displayCustomers(customers);

    // Load new customers count
    await loadNewCustomers();
  } catch (error) {
    console.error("Customer loading error:", error);
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 20px; color: #dc2626;">
          <i class="fa-solid fa-triangle-exclamation" style="margin-right: 6px;"></i>
          Unable to load customer data from database.
        </td>
      </tr>
    `;
  }
}

// =====================================================
// LOAD NEW CUSTOMERS THIS MONTH
// =====================================================
async function loadNewCustomers() {
  try {
    const response = await fetch(API_URL + "/new-this-month?_t=" + Date.now());
    const result = await response.json();

    if (result.success && document.getElementById("newCustomers")) {
      document.getElementById("newCustomers").innerText = result.count;
    }
  } catch (error) {
    console.error("New customer count error:", error);
  }
}

// =====================================================
// DISPLAY CUSTOMERS (VIEW & DELETE BUTTONS)
// =====================================================
function displayCustomers(customerList) {
  const tableBody = document.getElementById("customerTableBody");
  tableBody.innerHTML = "";

  if (!customerList || customerList.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 30px; color: #64748b;">
          No matching customer records found.
        </td>
      </tr>
    `;
    return;
  }

  customerList.forEach((customer) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td><strong>${customer.customer_id ?? ""}</strong></td>
      <td>${customer.customer_name ?? ""}</td>
      <td>${customer.phone_number ?? ""}</td>
      <td>${customer.age ? customer.age : "-"}</td>
      <td>${customer.gender ? customer.gender : "-"}</td>
      <td>${customer.city ? customer.city : "-"}</td>
      <td>
        <div class="action-btn-group">
          <!-- Blue View Button -->
          <button 
            class="action-btn btn-blue" 
            title="View Details"
            onclick="openModal('${customer.customer_id}')"
          >
            <i class="fa-solid fa-eye"></i>
          </button>

          <!-- Red Delete Button -->
          <button 
            class="action-btn btn-red" 
            title="Delete Customer"
            onclick="confirmDeleteCustomer('${customer.customer_id}')"
          >
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </td>
    `;

    tableBody.appendChild(row);
  });
}

// =====================================================
// PERMANENT DELETE WITH SWEETALERT CONFIRMATION
// =====================================================
function confirmDeleteCustomer(customerID) {
  Swal.fire({
    title: "Permanently Remove Customer?",
    text: `Do you really want to permanently remove customer ${customerID} from the database? This action cannot be undone.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#64748b",
    confirmButtonText: "Yes, Delete Permanently",
    cancelButtonText: "Cancel",
    reverseButtons: true
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        const response = await fetch(`${API_URL}/${customerID}`, {
          method: "DELETE"
        });
        const data = await response.json();

        if (response.ok && data.success) {
          await Swal.fire({
            icon: "success",
            title: "Deleted!",
            text: `Customer ${customerID} was permanently removed.`,
            timer: 1500,
            showConfirmButton: false
          });
          // Refresh customer list and counter
          await loadCustomers();
        } else {
          Swal.fire({
            icon: "error",
            title: "Delete Failed",
            text: data.message || "Could not delete customer record.",
            confirmButtonColor: "#0b2c6a"
          });
        }
      } catch (err) {
        console.error("Delete request error:", err);
        Swal.fire({
          icon: "error",
          title: "Network Error",
          text: "Server could not be reached to perform deletion.",
          confirmButtonColor: "#0b2c6a"
        });
      }
    }
  });
}


// =====================================================
// VIEW CUSTOMER (SWEETALERT / MODAL)
// =====================================================
async function openModal(customerID) {
  try {
    const response = await fetch(`${API_URL}/${customerID}?_t=${Date.now()}`);
    const result = await response.json();

    if (!result.success || !result.data) {
      Swal.fire({
        icon: "error",
        title: "Not Found",
        text: result.message || "Customer record not found.",
        confirmButtonColor: "#0b2c6a",
      });
      return;
    }

    const customer = result.data;

    // Check if inline modal exists on page
    const customerModal = document.getElementById("customerModal");
    if (customerModal) {
      document.getElementById("mID").innerText = customer.customer_id ?? "-";
      document.getElementById("mName").innerText =
        customer.customer_name ?? "-";
      document.getElementById("mPhone").innerText =
        customer.phone_number ?? customer.phone ?? "-";
      document.getElementById("mAge").innerText = customer.age || "-";
      document.getElementById("mGender").innerText = customer.gender || "-";
      document.getElementById("mCity").innerText =
        customer.city || customer.location || "-";
      customerModal.style.display = "block";
    } else {
      // Clean SweetAlert fallback if standard modal is absent
      Swal.fire({
        title: customer.customer_name,
        html: `
          <div style="text-align: left; font-size: 14.5px; line-height: 2;">
            <p><strong>Customer ID:</strong> ${customer.customer_id}</p>
            <p><strong>Phone:</strong> ${customer.phone_number || customer.phone || "-"}</p>
            <p><strong>Email:</strong> ${customer.email || "-"}</p>
            <p><strong>City / Address:</strong> ${customer.city || customer.location || "-"}</p>
            <p><strong>Gender:</strong> ${customer.gender || "-"}</p>
            <p><strong>Age:</strong> ${customer.age || "-"}</p>
          </div>
        `,
        icon: "info",
        confirmButtonColor: "#0b2c6a",
        confirmButtonText: "Close",
      });
    }
  } catch (error) {
    console.error("View error:", error);
    Swal.fire({
      icon: "error",
      title: "Fetch Error",
      text: "Unable to retrieve customer details.",
      confirmButtonColor: "#0b2c6a",
    });
  }
}

function closeModal() {
  const modal = document.getElementById("customerModal");
  if (modal) modal.style.display = "none";
}

// =====================================================
// EDIT CUSTOMER MODAL
// =====================================================
function openEditModal(customerID) {
  const customer = customers.find(
    (c) => String(c.customer_id) === String(customerID),
  );

  if (!customer) {
    Swal.fire({
      icon: "warning",
      title: "Not Found",
      text: "Selected customer could not be found in memory.",
      confirmButtonColor: "#0b2c6a",
    });
    return;
  }

  const editModal = document.getElementById("editModal");
  if (editModal) {
    document.getElementById("editID").value = customer.customer_id;
    document.getElementById("editName").value = customer.customer_name || "";
    document.getElementById("editAge").value = customer.age || "";
    document.getElementById("editGender").value = customer.gender || "";
    document.getElementById("editCity").value = customer.city || "";
    document.getElementById("editPhone").value = customer.phone_number || "";
    editModal.style.display = "block";
  }
}

function closeEditModal() {
  const modal = document.getElementById("editModal");
  if (modal) modal.style.display = "none";
}

// =====================================================
// SAVE CUSTOMER (WITH SWEETALERT NOTIFICATIONS)
// =====================================================
async function saveCustomer() {
  const customerID = document.getElementById("editID").value;
  const customerName = document.getElementById("editName").value.trim();
  const phone = document.getElementById("editPhone").value.trim();
  const age = document.getElementById("editAge").value;
  const gender = document.getElementById("editGender").value;
  const city = document.getElementById("editCity").value.trim();

  if (!customerName || !phone) {
    Swal.fire({
      icon: "warning",
      title: "Required Fields Missing",
      text: "Customer name and phone number are required.",
      confirmButtonColor: "#0b2c6a",
    });
    return;
  }

  const customerData = {
    customer_name: customerName,
    phone_number: phone,
    age: age,
    gender: gender,
    city: city,
  };

  try {
    const response = await fetch(`${API_URL}/${customerID}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(customerData),
    });

    const result = await response.json();

    if (!result.success) {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Unable to update customer.",
        confirmButtonColor: "#0b2c6a",
      });
      return;
    }

    closeEditModal();

    await Swal.fire({
      icon: "success",
      title: "Updated!",
      text: "Customer information has been saved successfully.",
      timer: 1400,
      showConfirmButton: false,
    });

    await loadCustomers();
  } catch (error) {
    console.error("Update customer error:", error);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Unable to reach server to update customer record.",
      confirmButtonColor: "#0b2c6a",
    });
  }
}

// =====================================================
// SEARCH / FILTER CUSTOMERS
// =====================================================
function searchCustomer() {
  const input = document.getElementById("searchCustomer");
  if (!input) return;

  const searchValue = input.value.toLowerCase().trim();

  if (searchValue === "") {
    displayCustomers(customers);
    return;
  }

  const filteredCustomers = customers.filter((customer) => {
    const id = String(customer.customer_id ?? "").toLowerCase();
    const name = String(customer.customer_name ?? "").toLowerCase();
    const phone = String(customer.phone_number ?? "").toLowerCase();
    const city = String(customer.city ?? "").toLowerCase();

    return (
      id.includes(searchValue) ||
      name.includes(searchValue) ||
      phone.includes(searchValue) ||
      city.includes(searchValue)
    );
  });

  displayCustomers(filteredCustomers);
}

// =====================================================
// MODAL CLICK-OUTSIDE DISMISSAL
// =====================================================
window.onclick = function (event) {
  const customerModal = document.getElementById("customerModal");
  const editModal = document.getElementById("editModal");

  if (customerModal && event.target === customerModal) {
    closeModal();
  }
  if (editModal && event.target === editModal) {
    closeEditModal();
  }
};

// =====================================================
// INITIALIZE ON DOM READY
// =====================================================
document.addEventListener("DOMContentLoaded", () => {
  loadCustomers();

  const searchInput = document.getElementById("searchCustomer");
  if (searchInput) {
    searchInput.addEventListener("input", searchCustomer);
  }
});
// Navigate to orders/deliveries filtered by this customer
function viewCustomerOrders(customerID) {
  const cleanID = String(customerID).replace("R", "");
  window.location.href = `orders.html?customer_id=${cleanID}`;
}

// SweetAlert2 Confirmation for Deleting a Customer
function confirmDeleteCustomer(customerID) {
  Swal.fire({
    title: "Delete Customer?",
    text: `Are you sure you want to remove customer ${customerID}? This cannot be undone.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#64748b",
    confirmButtonText: "Yes, Delete",
    cancelButtonText: "Cancel",
    reverseButtons: true
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        const res = await fetch(`${API_URL}/${customerID}`, { method: "DELETE" });
        const data = await res.json();

        if (res.ok && data.success) {
          Swal.fire({
            icon: "success",
            title: "Deleted!",
            text: "Customer has been removed.",
            timer: 1300,
            showConfirmButton: false
          });
          loadCustomers();
        } else {
          Swal.fire({
            icon: "error",
            title: "Error",
            text: data.message || "Unable to delete customer."
          });
        }
      } catch (err) {
        Swal.fire({
          icon: "error",
          title: "Network Error",
          text: "Server could not be reached."
        });
      }
    }
  });
}