const PRODUCTS_API = "http://127.0.0.1:5001/api/products";
let allProducts = [];

// Load products on page init
async function fetchProducts() {
  const grid = document.getElementById("productsGrid");

  try {
    const res = await fetch(`${PRODUCTS_API}?_t=${Date.now()}`);
    const result = await res.json();

    if (!result.success || !result.data) {
      grid.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-triangle-exclamation"></i>
          <p>Failed to load products. Please ensure the backend is running.</p>
        </div>`;
      return;
    }

    allProducts = result.data;
    renderProducts(allProducts);
  } catch (err) {
    console.error("Products error:", err);
    grid.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-wifi"></i>
        <p>Could not connect to product server.</p>
      </div>`;
  }
}
// ==========================================
// DYNAMIC FOOTER COMPANY CONTACT
// ==========================================
const SETTINGS_API = "http://127.0.0.1:5001/api/settings";

async function loadCompanyContact() {
  try {
    const res = await fetch(`${SETTINGS_API}?_t=${Date.now()}`);
    const result = await res.json();

    if (!result.success) return;

    // Supports flat data or nested company/contact objects
    const data = result.data || result.company || {};
    const contact = result.contact || {};

    const companyName = data.company_name || "Sri Nageswara Enterprises";
    const address = data.address || "Bengaluru, Karnataka";
    const phone = data.phone || contact.primary_phone || "+91 8147190234";
    const email = data.email || contact.support_email || "srinageswara.enterprise@gmail.com";

    if (document.getElementById("footerCompanyName")) {
      document.getElementById("footerCompanyName").innerText = companyName;
    }
    if (document.getElementById("copyCompanyName")) {
      document.getElementById("copyCompanyName").innerText = companyName;
    }
    if (document.getElementById("footerAddress")) {
      document.getElementById("footerAddress").innerText = address;
    }
    if (document.getElementById("footerPhone")) {
      document.getElementById("footerPhone").innerHTML = `<a href="tel:${phone}">${phone}</a>`;
    }
    if (document.getElementById("footerEmail")) {
      document.getElementById("footerEmail").innerHTML = `<a href="mailto:${email}">${email}</a>`;
    }
  } catch (err) {
    console.error("Failed to load company footer details:", err);
  }
}

// Call on startup alongside fetchProducts
loadCompanyContact();

// Render product card grid
function renderProducts(products) {
  const grid = document.getElementById("productsGrid");
  grid.innerHTML = "";

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-box-open"></i>
        <p>No materials matching your search query.</p>
      </div>`;
    return;
  }

  products.forEach((p) => {
    // Resolve clean image path
    const imgSrc = p.image.startsWith("http") || p.image.startsWith("../") 
      ? p.image 
      : `../images/${p.image}`;

    const formattedPrice = parseFloat(p.price_per_unit).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    // Check stock status dynamically (handles backend 'status' or numeric comparison)
    const stockStatus = (p.status || "").toLowerCase();
    const currentStock = parseFloat(p.current_stock) || 0;
    const reorderLevel = parseFloat(p.reorder_level) || 0;
    
    // Determine if it is low stock
    const isLowStock = stockStatus === "low" || (p.current_stock !== undefined && currentStock <= reorderLevel);

    // Build dynamic badge HTML based on stock condition
    const stockBadgeHtml = isLowStock
      ? `<span class="available low-stock" style="background-color: #fee2e2; color: #991b1b;"><i class="fa-solid fa-triangle-exclamation"></i> Low Stock / Reorder</span>`
      : `<span class="available" style="background-color: #dcfce7; color: #166534;"><i class="fa-solid fa-circle-check"></i> Available</span>`;

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="img-wrap">
        <img src="${imgSrc}" alt="${p.product_name}" onerror="this.src='../images/cement.png'" />
      </div>
      <h3>${p.product_name}</h3>
      <p class="unit-tag"><i class="fa-solid fa-cube"></i> Unit: <strong>${p.unit}</strong></p>
      <div class="card-price">₹${formattedPrice} <span class="per-unit">/ ${p.unit}</span></div>
      ${stockBadgeHtml}
      <button class="btn-details" onclick="showProductDetails('${p.product_id}')">
        <i class="fa-solid fa-eye"></i> View Details
      </button>
    `;
    grid.appendChild(card);
  });
}

// SweetAlert2 Product Details Popup
function showProductDetails(productId) {
  const p = allProducts.find((item) => String(item.product_id) === String(productId));
  if (!p) return;

  const imgSrc = p.image.startsWith("http") || p.image.startsWith("../") 
    ? p.image 
    : `../images/${p.image}`;

  const formattedPrice = parseFloat(p.price_per_unit).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  // Check stock status dynamically (same logic as card rendering)
  const stockStatus = (p.status || "").toLowerCase();
  const currentStock = parseFloat(p.current_stock) || 0;
  const reorderLevel = parseFloat(p.reorder_level) || 0;
  const isLowStock = stockStatus === "low" || (p.current_stock !== undefined && currentStock <= reorderLevel);

  // Build dynamic modal badge HTML
  const modalBadgeHtml = isLowStock
    ? `<span class="modal-badge low-stock" style="background-color: #fee2e2; color: #991b1b;"><i class="fa-solid fa-triangle-exclamation"></i> Low Stock / Reorder</span>`
    : `<span class="modal-badge instock" style="background-color: #dcfce7; color: #166534;"><i class="fa-solid fa-check"></i> In Stock</span>`;

  Swal.fire({
    title: `<span style="color:#0b2c6a; font-size:24px; font-weight:700;">${p.product_name}</span>`,
    html: `
      <div class="modal-product-view">
        <div class="modal-img-wrap">
          <img src="${imgSrc}" alt="${p.product_name}" onerror="this.src='../images/cement.png'" />
        </div>
        <div class="modal-info-wrap">
          <div class="modal-badge-row">
            ${modalBadgeHtml}
            <span class="modal-badge id">Code: ${p.product_id}</span>
          </div>
          
          <div class="modal-price-box">
            <span class="rate-label">Current Rate</span>
            <h2 class="rate-val">₹${formattedPrice} <small>/ ${p.unit}</small></h2>
          </div>

          <div class="modal-desc-box">
            <h4>Description & Applications</h4>
            <p>${p.description}</p>
          </div>

          <div class="modal-specs-table">
            <div class="modal-spec-row">
              <span class="spec-label"><i class="fa-solid fa-scale-balanced"></i> Sold By Unit</span>
              <span class="spec-val">${p.unit}</span>
            </div>
            <div class="modal-spec-row">
              <span class="spec-label"><i class="fa-solid fa-truck"></i> Delivery</span>
              <span class="spec-val">Tracked Dispatch Available</span>
            </div>
          </div>
        </div>
      </div>
    `,
    showCloseButton: true,
    showConfirmButton: false,
    showCancelButton: false,
    width: "560px",
    padding: "24px",
    customClass: {
      popup: "swal-product-custom-popup"
    }
  });
}

// Live Search Filter
function filterProducts() {
  const query = document.getElementById("searchInput").value.toLowerCase().trim();
  const filtered = allProducts.filter((p) =>
    p.product_name.toLowerCase().includes(query) ||
    p.description.toLowerCase().includes(query) ||
    p.unit.toLowerCase().includes(query)
  );
  renderProducts(filtered);
}

// Filter by clicked Category Box
function searchCategory(cat) {
  document.getElementById("searchInput").value = cat;
  filterProducts();
  window.scrollTo({ top: 380, behavior: "smooth" });
}

fetchProducts();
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