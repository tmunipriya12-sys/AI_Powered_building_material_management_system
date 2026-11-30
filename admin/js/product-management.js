const API = "http://127.0.0.1:5001/api/products";

let products = [];

// ================= INITIAL LOAD =================
document.addEventListener("DOMContentLoaded", () => {
  loadProducts();
  loadSummary();
});

// ================= SUMMARY CARDS =================
async function loadSummary() {
  try {
    const res = await fetch(API + "/summary?_t=" + Date.now());
    const data = await res.json();

    const totalEl = document.getElementById("totalProducts");
    const availEl = document.getElementById("availableProducts");
    const lowEl = document.getElementById("lowStock");

    if (totalEl) totalEl.innerText = data.total ?? 0;
    if (availEl) availEl.innerText = data.available ?? 0;
    if (lowEl) lowEl.innerText = data.low_stock ?? 0;
  } catch (err) {
    console.error("Failed to load summary stats:", err);
  }
}

// ================= LOAD PRODUCTS =================
async function loadProducts() {
  const body = document.getElementById("productTableBody");
  body.innerHTML = `
    <tr>
      <td colspan="8" style="text-align: center; padding: 25px; color: #64748b;">
        <i class="fa-solid fa-spinner fa-spin"></i> Loading products...
      </td>
    </tr>
  `;

  try {
    const res = await fetch(API + "/?_t=" + Date.now());
    const result = await res.json();

    if (!result.success) {
      throw new Error(result.message || "Failed to load products");
    }

    products = result.data || [];
    displayProducts(products);
  } catch (err) {
    console.error(err);
    body.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 20px; color: #dc2626;">
          <i class="fa-solid fa-triangle-exclamation"></i> Unable to load products.
        </td>
      </tr>
    `;
  }
}

// ================= DISPLAY PRODUCTS (ICON BUTTONS) =================
function displayProducts(list) {
  const body = document.getElementById("productTableBody");
  body.innerHTML = "";

  if (!list || list.length === 0) {
    body.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; padding: 25px; color: #64748b;">
          No matching products found.
        </td>
      </tr>
    `;
    return;
  }

  list.forEach((p) => {
    const statusClass =
      p.stock_status === "Low"
        ? "status-low"
        : p.stock_status === "Moderate"
          ? "status-moderate"
          : "status-high";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>
        <img 
          src="../images/${p.image || "bricks.png"}" 
          class="product-img" 
          onerror="this.src='../images/bricks.png'"
        />
      </td>
      <td><strong>${p.product_id}</strong></td>
      <td>${p.product_name}</td>
      <td>${p.unit || "-"}</td>
      <td>₹${Number(p.price_per_unit || 0).toLocaleString("en-IN")}</td>
      <td>
        <span class="status-badge ${statusClass}">
          ${p.stock_status || "Healthy"}
        </span>
      </td>
      <td style="max-width: 250px; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
        ${p.description || "-"}
      </td>
      <td>
        <div class="action-btn-group">
          <button 
            class="action-btn btn-blue" 
            title="View Details"
            onclick="viewProduct('${p.product_id}')"
          >
            <i class="fa-solid fa-eye"></i>
          </button>

          <button 
            class="action-btn btn-amber" 
            title="Edit Product"
            onclick="editProduct('${p.product_id}')"
          >
            <i class="fa-solid fa-pen-to-square"></i>
          </button>

          <button 
            class="action-btn btn-red" 
            title="Delete Product"
            onclick="deleteProduct('${p.product_id}')"
          >
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </td>
    `;
    body.appendChild(row);
  });
}

// ================= SEARCH PRODUCTS =================
function searchProduct() {
  const inputEl = document.getElementById("searchProduct");
  const value = inputEl ? inputEl.value.trim().toLowerCase() : "";

  const filtered = products.filter((p) => {
    const id = (p.product_id || "").toLowerCase();
    const name = (p.product_name || "").toLowerCase();
    return id.includes(value) || name.includes(value);
  });

  displayProducts(filtered);
}

// ================= VIEW PRODUCT =================
async function viewProduct(id) {
  try {
    const res = await fetch(`${API}/${id}?_t=${Date.now()}`);
    const result = await res.json();

    if (!result.success || !result.data) {
      Swal.fire({
        icon: "error",
        title: "Not Found",
        text: "Product details could not be retrieved.",
        confirmButtonColor: "#143a73",
      });
      return;
    }

    const p = result.data;

    document.getElementById("productImage").src =
      `../images/${p.image || "bricks.png"}`;
    document.getElementById("pName").innerText = p.product_name;
    document.getElementById("pID").innerText = p.product_id;
    document.getElementById("pUnit").innerText = p.unit;
    document.getElementById("pPrice").innerText = Number(
      p.price_per_unit || 0,
    ).toLocaleString("en-IN");
    document.getElementById("pStock").innerText = p.current_stock ?? "N/A";
    document.getElementById("pStatus").innerText = p.stock_status;
    document.getElementById("pDescription").innerText =
      p.description || "No description available.";

    document.getElementById("productModal").style.display = "block";
  } catch (err) {
    console.error("View product error:", err);
  }
}

// ================= ADD PRODUCT =================
function openAdd() {
  document.getElementById("addID").value = "";
  document.getElementById("addName").value = "";
  document.getElementById("addPrice").value = "";
  document.getElementById("addDescription").value = "";
  document.getElementById("addModal").style.display = "block";
}

async function addProduct() {
  const id = document.getElementById("addID").value.trim();
  const name = document.getElementById("addName").value.trim();
  const unit = document.getElementById("addUnit").value;
  const price = document.getElementById("addPrice").value;
  const image = document.getElementById("addImage").value;
  const description = document.getElementById("addDescription").value.trim();

  if (!id || !name || !price) {
    Swal.fire({
      icon: "warning",
      title: "Missing Information",
      text: "Product ID, Name, and Price are required.",
      confirmButtonColor: "#143a73",
    });
    return;
  }

  try {
    const res = await fetch(API + "/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: id,
        product_name: name,
        unit: unit,
        price_per_unit: parseFloat(price),
        description: description,
        image: image,
      }),
    });

    const result = await res.json();

    if (result.success) {
      closeAdd();
      await Swal.fire({
        icon: "success",
        title: "Product Added!",
        text: `${name} has been added to the catalog.`,
        timer: 1400,
        showConfirmButton: false,
      });
      await loadProducts();
      await loadSummary();
    } else {
      Swal.fire({
        icon: "error",
        title: "Addition Failed",
        text: result.message || "Unable to add product.",
        confirmButtonColor: "#143a73",
      });
    }
  } catch (err) {
    console.error("Add error:", err);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Unable to reach server to save product.",
      confirmButtonColor: "#143a73",
    });
  }
}

// ================= EDIT PRODUCT =================
function editProduct(id) {
  const p = products.find((x) => String(x.product_id) === String(id));

  if (!p) {
    Swal.fire({
      icon: "warning",
      title: "Not Found",
      text: "Product not found.",
      confirmButtonColor: "#143a73",
    });
    return;
  }

  // Populate values safely
  const editIdEl = document.getElementById("editID");
  const editImgEl = document.getElementById("editImage");
  const editNameEl = document.getElementById("editName");
  const editUnitEl = document.getElementById("editUnit");
  const editPriceEl = document.getElementById("editPrice");
  const editDescEl = document.getElementById("editDescription");

  if (editIdEl) editIdEl.value = p.product_id;
  if (editImgEl) editImgEl.value = p.image || "bricks.png";
  if (editNameEl) editNameEl.value = p.product_name || "";
  if (editUnitEl) editUnitEl.value = p.unit || "Brick";
  if (editPriceEl) editPriceEl.value = p.price_per_unit || 0;
  if (editDescEl) editDescEl.value = p.description || "";

  const editModal = document.getElementById("editModal");
  if (editModal) {
    editModal.style.display = "block";
  }
}

async function updateProduct() {
  const id = document.getElementById("editID").value;
  const name = document.getElementById("editName").value.trim();
  const unitEl = document.getElementById("editUnit");
  const unit = unitEl ? unitEl.value : "Brick";
  const price = document.getElementById("editPrice").value;
  const image = document.getElementById("editImage").value;
  const description = document.getElementById("editDescription").value.trim();

  if (!name || !price) {
    Swal.fire({
      icon: "warning",
      title: "Missing Fields",
      text: "Product name and price cannot be empty.",
      confirmButtonColor: "#143a73",
    });
    return;
  }

  try {
    const res = await fetch(`${API}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_name: name,
        unit: unit,
        price_per_unit: parseFloat(price),
        description: description,
        image: image,
      }),
    });

    const result = await res.json();

    if (result.success) {
      closeEdit();
      await Swal.fire({
        icon: "success",
        title: "Updated!",
        text: "Product details saved successfully.",
        timer: 1300,
        showConfirmButton: false,
      });
      await loadProducts();
      await loadSummary();
    } else {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Failed to update product.",
        confirmButtonColor: "#143a73",
      });
    }
  } catch (err) {
    console.error("Update error:", err);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Could not connect to update product.",
      confirmButtonColor: "#143a73",
    });
  }
}

function closeEdit() {
  const modal = document.getElementById("editModal");
  if (modal) {
    modal.style.display = "none";
  }
}

// ================= DELETE PRODUCT (SWEETALERT CONFIRMATION) =================
function deleteProduct(id) {
  const p = products.find((x) => x.product_id === id);
  const displayName = p ? `${p.product_name} (${id})` : `Product ${id}`;

  Swal.fire({
    title: "Delete Product?",
    text: `Do you really want to permanently remove ${displayName} from the catalog? This cannot be undone.`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#64748b",
    confirmButtonText: "Yes, Delete Permanently",
    cancelButtonText: "Cancel",
    reverseButtons: true,
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        const res = await fetch(`${API}/${id}`, { method: "DELETE" });
        const data = await res.json();

        if (res.ok && data.success) {
          await Swal.fire({
            icon: "success",
            title: "Deleted!",
            text: `${displayName} has been removed.`,
            timer: 1400,
            showConfirmButton: false,
          });
          await loadProducts();
          await loadSummary();
        } else {
          Swal.fire({
            icon: "error",
            title: "Deletion Failed",
            text: data.message || "Could not delete this product.",
            confirmButtonColor: "#143a73",
          });
        }
      } catch (err) {
        console.error("Delete error:", err);
        Swal.fire({
          icon: "error",
          title: "Network Error",
          text: "Server could not be reached to perform deletion.",
          confirmButtonColor: "#143a73",
        });
      }
    }
  });
}

// ================= MODAL CLOSERS =================
function closeProduct() {
  document.getElementById("productModal").style.display = "none";
}

function closeAdd() {
  document.getElementById("addModal").style.display = "none";
}

function closeEdit() {
  document.getElementById("editModal").style.display = "none";
}

window.onclick = function (event) {
  const modals = [
    document.getElementById("productModal"),
    document.getElementById("addModal"),
    document.getElementById("editModal"),
  ];

  modals.forEach((modal) => {
    if (modal && event.target === modal) {
      modal.style.display = "none";
    }
  });
};
