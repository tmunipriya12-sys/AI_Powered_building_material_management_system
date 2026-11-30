const API_BASE = "http://127.0.0.1:5001/api";

let cachedProducts = [];

document.addEventListener("DOMContentLoaded", () => {
  loadLiveSettings();
  loadFeaturedProducts();
  setupModalOutsideClick();
});

// =====================================================
// 1. DYNAMIC TOPBAR & FOOTER SETTINGS
// =====================================================
async function loadLiveSettings() {
  try {
    const res = await fetch(`${API_BASE}/settings?_t=${Date.now()}`);
    if (!res.ok) return;
    const result = await res.json();

    if (!result.success) return;

    const comp = result.company || {};
    const contact = result.contact || {};

    // Topbar & links
    const phoneEl = document.getElementById("phone");
    const phoneLink = document.getElementById("phoneLink");
    const footerPhone = document.getElementById("footerPhone");
    const primaryPhone = contact.primary_phone || comp.phone1 || comp.phone;
    if (phoneEl && primaryPhone) {
      phoneEl.textContent = primaryPhone;
      if (phoneLink) phoneLink.href = `tel:${primaryPhone}`;
      if (footerPhone) {
        footerPhone.textContent = primaryPhone;
        footerPhone.href = `tel:${primaryPhone}`;
      }
    }

    const emailEl = document.getElementById("email");
    const emailLink = document.getElementById("emailLink");
    const footerEmail = document.getElementById("footerEmail");
    const supportEmail = contact.support_email || comp.email;
    if (emailEl && supportEmail) {
      emailEl.textContent = supportEmail;
      if (emailLink) emailLink.href = `mailto:${supportEmail}`;
      if (footerEmail) {
        footerEmail.textContent = supportEmail;
        footerEmail.href = `mailto:${supportEmail}`;
      }
    }

    const footerComp = document.getElementById("footerCompany");
    if (footerComp && comp.company_name) {
      footerComp.textContent = comp.company_name;
    }

    const addressEl = document.getElementById("address");
    if (addressEl && comp.address) {
      addressEl.textContent = comp.address;
    }

    const hoursEl = document.getElementById("workingHours");
    if (hoursEl) {
      hoursEl.textContent = comp.working_hours || "Mon - Sat: 8:00 AM - 7:00 PM";
    }
  } catch (err) {
    console.warn("Could not load dynamic settings:", err);
  }
}

// =====================================================
// 2. LOAD FEATURED PRODUCTS
// =====================================================
async function loadFeaturedProducts() {
  const container = document.getElementById("featuredProducts");
  if (!container) return;

  try {
    const res = await fetch(`${API_BASE}/products?_t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const result = await res.json();

    // Safely parse array response regardless of wrapper
    cachedProducts = Array.isArray(result)
      ? result
      : result.data || result.products || [];

    if (!cachedProducts || cachedProducts.length === 0) {
      container.innerHTML = `<p style="text-align: center; width: 100%; color: #666;">No products available.</p>`;
      return;
    }

    container.innerHTML = cachedProducts
      .map((p, index) => {
        const title = p.product_name || p.name || "Product";
        const price = p.price_per_unit || p.price || p.unit_price || "0";
        const unit = p.unit || p.unit_type || "unit";

        let rawImg = p.image || p.product_image || p.image_url || "";
        let imgSrc = "images/logo.png";

        if (rawImg) {
          if (rawImg.startsWith("http") || rawImg.startsWith("data:")) {
            imgSrc = rawImg;
          } else if (rawImg.startsWith("images/")) {
            imgSrc = rawImg;
          } else {
            imgSrc = `images/${rawImg}`;
          }
        }

        return `
        <div class="product-card" onclick="window.openProductModal(${index})">
          <div class="product-img-box">
            <img 
              src="${imgSrc}" 
              alt="${title}" 
              onerror="this.onerror=null; this.src='images/logo.png';" 
            />
          </div>
          <div class="product-info">
            <h3>${title}</h3>
            <p class="price">₹${Number(price).toLocaleString("en-IN")} <span>/ ${unit}</span></p>
            <button 
              type="button" 
              class="view-btn" 
              onclick="event.stopPropagation(); window.openProductModal(${index});"
            >
              View Details
            </button>
          </div>
        </div>
      `;
      })
      .join("");
  } catch (err) {
    console.error("Failed to load products:", err);
    container.innerHTML = `<p style="text-align: center; width: 100%; color: red;">Failed to load products.</p>`;
  }
}

// =====================================================
// 3. MODAL POPUP LOGIC (Bound to window for HTML access)
// =====================================================
window.openProductModal = function (index) {
  const p = cachedProducts[index];
  if (!p) {
    console.warn("No product found at index:", index);
    return;
  }

  const modal = document.getElementById("productModal");
  if (!modal) {
    console.error("Element #productModal not found in DOM.");
    return;
  }

  const title = p.product_name || p.name || "Product Details";
  const price = p.price_per_unit || p.price || p.unit_price || "0";
  const unit = p.unit || p.unit_type || "unit";
  const description =
    p.description ||
    p.product_description ||
    "High quality construction material supplied across Bengaluru.";

  let rawImg = p.image || p.product_image || p.image_url || "";
  let imgSrc = "images/logo.png";
  if (rawImg) {
    if (rawImg.startsWith("http") || rawImg.startsWith("data:")) {
      imgSrc = rawImg;
    } else if (rawImg.startsWith("images/")) {
      imgSrc = rawImg;
    } else {
      imgSrc = `images/${rawImg}`;
    }
  }

  // Populate data safely
  const imgEl = document.getElementById("modalImg");
  const titleEl = document.getElementById("modalTitle");
  const priceEl = document.getElementById("modalPrice");
  const unitEl = document.getElementById("modalUnit");
  const descEl = document.getElementById("modalDesc");

  if (imgEl) imgEl.src = imgSrc;
  if (titleEl) titleEl.innerText = title;
  if (priceEl) priceEl.innerText = `₹${Number(price).toLocaleString("en-IN")}`;
  if (unitEl) unitEl.innerText = unit;
  if (descEl) descEl.innerText = description;

  // Display modal
  modal.style.setProperty("display", "flex", "important");
  modal.classList.add("active");
  document.body.style.overflow = "hidden";
};

window.closeModal = function () {
  const modal = document.getElementById("productModal");
  if (modal) {
    modal.style.setProperty("display", "none", "important");
    modal.classList.remove("active");
    document.body.style.overflow = "auto";
  }
};

function setupModalOutsideClick() {
  const modal = document.getElementById("productModal");
  if (!modal) return;

  window.addEventListener("click", (e) => {
    if (e.target === modal) {
      window.closeModal();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      window.closeModal();
    }
  });
}