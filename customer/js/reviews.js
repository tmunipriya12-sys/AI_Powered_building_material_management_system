const REVIEWS_API = "http://127.0.0.1:5001/api/reviews";
const PRODUCTS_API = "http://127.0.0.1:5001/api/products";
const CUSTOMER_API = "http://127.0.0.1:5001/api/customers";
const SETTINGS_API = "http://127.0.0.1:5001/api/settings";

document.addEventListener("DOMContentLoaded", () => {
  // 1. Fetch Logged-in Customer Name from DB
  loadCustomerDetails();

  // 2. Fetch Products from DB into Dropdown
  loadProductDropdown();

  // 3. Fetch All Reviews from DB
  loadAllReviews();

  // 4. Fetch Dynamic Footer Contact
  loadCompanyFooter();

  // 5. Setup Form Submit
  const form = document.getElementById("reviewForm");
  if (form) {
    form.addEventListener("submit", handleReviewSubmit);
  }
});

// ==========================================
// 1. FETCH CUSTOMER NAME DIRECTLY FROM DB
// ==========================================
async function loadCustomerDetails() {
  const nameInput = document.getElementById("reviewerName");
  if (!nameInput) return;

  const customerId = sessionStorage.getItem("customer_id");
  const storedUser =
    sessionStorage.getItem("customer_name") ||
    sessionStorage.getItem("username") ||
    "";

  // 1. If we have customer_id, fetch fresh customer_name directly from DB
  if (customerId && customerId !== "null" && customerId !== "undefined") {
    try {
      const res = await fetch(
        `http://127.0.0.1:5001/api/customers/${customerId}?_t=${Date.now()}`,
      );
      const result = await res.json();
      if (
        res.ok &&
        result.success &&
        result.data &&
        result.data.customer_name
      ) {
        nameInput.value = result.data.customer_name;
        // Update session so other pages have the clean name too
        sessionStorage.setItem("customer_name", result.data.customer_name);
        return;
      }
    } catch (err) {
      console.warn("Error fetching customer by ID:", err);
    }
  }

  // 2. If the stored session value is an email, query DB by email
  if (storedUser.includes("@")) {
    try {
      const res = await fetch(
        `http://127.0.0.1:5001/api/customers/by-email?email=${encodeURIComponent(storedUser)}&_t=${Date.now()}`,
      );
      const result = await res.json();
      if (
        res.ok &&
        result.success &&
        result.data &&
        result.data.customer_name
      ) {
        nameInput.value = result.data.customer_name;
        sessionStorage.setItem("customer_name", result.data.customer_name);
        sessionStorage.setItem("customer_id", result.data.customer_id);
        return;
      }
    } catch (err) {
      console.warn("Error fetching customer by email:", err);
    }

    // If query fails, strip the domain part as a temporary display (e.g. manasa from manasa@gmail.com)
    const fallbackName = storedUser.split("@")[0];
    nameInput.value =
      fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1);
    return;
  }

  // 3. Fallback to stored plain name
  if (storedUser) {
    nameInput.value = storedUser;
  } else {
    nameInput.placeholder = "Please log in to submit a review";
  }
}
// ==========================================
// 2. FETCH PRODUCTS DIRECTLY FROM DB TABLE
// ==========================================
async function loadProductDropdown() {
  const select = document.getElementById("productSelect");
  if (!select) return;

  try {
    const res = await fetch(`${PRODUCTS_API}?_t=${Date.now()}`);
    const result = await res.json();

    const productList = result.data || result.products || [];

    if (Array.isArray(productList) && productList.length > 0) {
      select.innerHTML =
        '<option value="">-- Choose Product / Material --</option>';
      productList.forEach((p) => {
        const unitLabel = p.unit ? ` (${p.unit})` : "";
        select.innerHTML += `<option value="${p.product_id}">${p.product_name}${unitLabel}</option>`;
      });
    } else {
      select.innerHTML =
        '<option value="">No materials found in database</option>';
    }
  } catch (err) {
    console.error("Failed to load products from database:", err);
    select.innerHTML = '<option value="">Failed to load products</option>';
  }
}

// ==========================================
// 3. FETCH REVIEWS FROM DB
// ==========================================
async function loadAllReviews() {
  const grid = document.getElementById("testimonialGrid");
  if (!grid) return;

  try {
    const res = await fetch(`${REVIEWS_API}?_t=${Date.now()}`);
    const result = await res.json();

    if (
      !res.ok ||
      !result.success ||
      !result.data ||
      result.data.length === 0
    ) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 40px; color: #64748b;">
          <i class="fa-regular fa-comment-dots" style="font-size: 38px; color: #ff9800; margin-bottom: 10px;"></i>
          <h3>No Reviews Yet</h3>
          <p>Be the first customer to share feedback for Sri Nageswara Enterprises.</p>
        </div>`;
      return;
    }

    grid.innerHTML = "";
    result.data.forEach((r) => {
      const card = document.createElement("div");
      card.className = "testimonial-card";

      const starCount = parseInt(r.rating) || 5;
      let starsHtml = "";
      for (let i = 1; i <= 5; i++) {
        starsHtml += i <= starCount ? "⭐" : "☆";
      }

      card.innerHTML = `
        <i class="fa-solid fa-circle-user user-icon"></i>
        <h3>${r.customer_name}</h3>
        <span class="product-tag"><i class="fa-solid fa-cube"></i> ${r.product_name}</span>
        <div class="stars">${starsHtml}</div>
        <p>"${r.review_text}"</p>
        <small class="review-date">${r.formatted_date || r.review_date || "Recent"}</small>
      `;
      grid.appendChild(card);
    });
  } catch (err) {
    console.error("Reviews load error:", err);
    grid.innerHTML = `<p style="grid-column: 1 / -1; text-align: center; color: #ef4444;">Unable to load reviews from server.</p>`;
  }
}

// ==========================================
// 4. SUBMIT REVIEW TO DB
// ==========================================
async function handleReviewSubmit(e) {
  e.preventDefault();

  const customerId = sessionStorage.getItem("customer_id");
  const productId = document.getElementById("productSelect").value;
  const rating = document.getElementById("ratingSelect").value;
  const reviewText = document.getElementById("reviewFeedback").value.trim();

  if (!customerId) {
    Swal.fire({
      icon: "warning",
      title: "Login Required",
      text: "Please log in to your account before posting a review.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  if (!productId || !reviewText) {
    Swal.fire({
      icon: "warning",
      title: "Incomplete Form",
      text: "Please select a product and write your feedback.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  const payload = {
    customer_id: parseInt(customerId),
    product_id: productId,
    rating: parseInt(rating),
    review_text: reviewText,
  };

  try {
    const res = await fetch(REVIEWS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await res.json();

    if (res.ok && result.success) {
      await Swal.fire({
        icon: "success",
        title: "Review Submitted!",
        text: "Thank you for supporting Sri Nageswara Enterprises.",
        confirmButtonColor: "#0b1536",
      });

      document.getElementById("reviewFeedback").value = "";
      document.getElementById("productSelect").selectedIndex = 0;
      loadAllReviews(); // Live reload of reviews
    } else {
      Swal.fire({
        icon: "error",
        title: "Submission Error",
        text: result.message || "Failed to submit review.",
        confirmButtonColor: "#0b1536",
      });
    }
  } catch (err) {
    console.error("Submit error:", err);
    Swal.fire({
      icon: "error",
      title: "Connection Error",
      text: "Could not reach the server to submit your review.",
      confirmButtonColor: "#0b1536",
    });
  }
}

// ==========================================
// 5. DYNAMIC FOOTER COMPANY CONTACT
// ==========================================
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
      sessionStorage.clear();
      localStorage.clear();
      Swal.fire({
        icon: "success",
        title: "Logged Out",
        text: "You have been signed out successfully.",
        showConfirmButton: false,
        timer: 1000
      }).then(() => {
        window.location.href = "../auth/login.html";
      });
    }
  });
}