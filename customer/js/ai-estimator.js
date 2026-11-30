const ESTIMATOR_API = "http://127.0.0.1:5001/api/estimate";
const SETTINGS_API = "http://127.0.0.1:5001/api/settings";

async function loadCompanyContact() {
  try {
    const res = await fetch(`${SETTINGS_API}?_t=${Date.now()}`);
    const result = await res.json();
    if (!result.success) return;

    const data = result.data || result.company || {};
    const contact = result.contact || {};

    const companyName = data.company_name || "Sri Nageswara Enterprises";
    const address = data.address || "Bengaluru, Karnataka";
    const phone = data.phone || contact.primary_phone || "+91 8147190234";
    const email = data.email || contact.support_email || "srinageswara.enterprise@gmail.com";

    if (document.getElementById("footerCompanyName")) document.getElementById("footerCompanyName").innerText = companyName;
    if (document.getElementById("copyCompanyName")) document.getElementById("copyCompanyName").innerText = companyName;
    if (document.getElementById("footerAddress")) document.getElementById("footerAddress").innerText = address;
    if (document.getElementById("footerPhone")) document.getElementById("footerPhone").innerHTML = `<a href="tel:${phone}">${phone}</a>`;
    if (document.getElementById("footerEmail")) document.getElementById("footerEmail").innerHTML = `<a href="mailto:${email}">${email}</a>`;
  } catch (err) {
    console.error("Failed to load company details:", err);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadCompanyContact();

  const form = document.getElementById("estimatorForm");
  const placeholderCard = document.getElementById("placeholderCard");
  const resultsContainer = document.getElementById("resultsContainer");
  const submitBtn = document.getElementById("submitBtn");

  // Keep results hidden on page launch
  resultsContainer.style.display = "none";
  placeholderCard.style.display = "block";

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Calculating...';
    submitBtn.disabled = true;

    const payload = {
      construction_type: document.getElementById("construction_type").value,
      length_ft: parseFloat(document.getElementById("length_ft").value),
      width_ft: parseFloat(document.getElementById("width_ft").value),
      no_of_floors: parseInt(document.getElementById("no_of_floors").value),
      slab_inch: parseFloat(document.getElementById("slab_inch").value || 5.0)
    };

    try {
      const res = await fetch(ESTIMATOR_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const result = await res.json();

      if (result.success && result.data) {
        const q = result.data.quantities;

        // Render quantity rows
        document.getElementById("quantitiesTable").innerHTML = `
          <tr><td>Cement</td><td><strong>${q.cement_bags.toLocaleString("en-IN")}</strong> Bags</td></tr>
          <tr><td>Steel Reinforcement</td><td><strong>${q.steel_tonnes}</strong> Tonnes</td></tr>
          <tr><td>Manufactured Sand (M-Sand)</td><td><strong>${q.m_sand_tonnes}</strong> Tonnes</td></tr>
          <tr><td>Plastering Sand (P-Sand)</td><td><strong>${q.p_sand_tonnes}</strong> Tonnes</td></tr>
          <tr><td>20mm Coarse Aggregate</td><td><strong>${q.jelly_20mm_tonnes}</strong> Tonnes</td></tr>
          <tr><td>40mm Coarse Aggregate</td><td><strong>${q.jelly_40mm_tonnes}</strong> Tonnes</td></tr>
          <tr><td>Internal Partition Bricks (4")</td><td><strong>${q.bricks_4inch.toLocaleString("en-IN")}</strong> Pcs</td></tr>
          <tr><td>External Load Bricks (8")</td><td><strong>${q.bricks_8inch.toLocaleString("en-IN")}</strong> Pcs</td></tr>
          <tr><td>Solid Concrete Blocks (6")</td><td><strong>${q.bricks_6inch.toLocaleString("en-IN")}</strong> Pcs</td></tr>
        `;

        // Render formatted cost directly below
        const formattedCost = Number(result.data.estimated_cost).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        });
        document.getElementById("totalCost").innerText = `₹ ${formattedCost}`;

        // Swap view from placeholder to results
        placeholderCard.style.display = "none";
        resultsContainer.style.display = "flex";
      } else {
        alert("Estimation Error: " + (result.message || "Failed to calculate"));
      }
    } catch (err) {
      console.error("API Error:", err);
      alert("Could not reach backend on http://127.0.0.1:5001. Please make sure app.py is running.");
    } finally {
      submitBtn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Generate AI Estimation';
      submitBtn.disabled = false;
    }
  });
});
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