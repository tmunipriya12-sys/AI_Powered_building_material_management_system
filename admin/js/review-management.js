const API = "http://127.0.0.1:5001/api/reviews";
let reviews = [];

// ===================================================
// LOAD REVIEWS
// ===================================================
async function loadReviews() {
  try {
    const res = await fetch(API);
    const result = await res.json();
    reviews = result.data || [];
    displayReviews(reviews);
    updateCards();
  } catch (err) {
    console.error("Failed to load reviews:", err);
    document.getElementById("reviewTableBody").innerHTML = `
      <tr><td colspan="6" style="color: red;">Error loading reviews. Check backend connection.</td></tr>
    `;
  }
}

// ===================================================
// DISPLAY TABLE
// ===================================================
function displayReviews(data) {
  const tbody = document.getElementById("reviewTableBody");
  tbody.innerHTML = "";

  if (data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6">No Reviews Found</td></tr>`;
    return;
  }

  data.forEach((r) => {
    let stars = "★★★★★".slice(0, r.rating);
    stars = stars.padEnd(5, "☆");

    tbody.innerHTML += `
      <tr>
        <td><strong>${r.review_id}</strong></td>
        <td>${r.customer_name}</td>
        <td>${r.product_name}</td>
        <td style="color: #ffc107; font-size: 16px;">${stars}</td>
        <td style="white-space: nowrap;">${r.review_date}</td>
        <td>
          <div class="action-buttons-group">
            <button class="view" title="View Review" onclick="viewReview('${r.review_id}')">
              <i class="fa-solid fa-eye"></i>
            </button>
            <button class="delete" title="Delete Review" onclick="deleteReview('${r.review_id}')">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  });
}

// ===================================================
// SUMMARY CARDS
// ===================================================
function updateCards() {
  document.getElementById("totalReviews").innerText = reviews.length;

  let total = 0;
  reviews.forEach((r) => (total += Number(r.rating) || 0));

  const avg = reviews.length ? (total / reviews.length).toFixed(1) : "0.0";
  document.getElementById("averageRating").innerText = avg + " ★";

  document.getElementById("fiveStar").innerText = reviews.filter(
    (r) => Number(r.rating) === 5
  ).length;

  document.getElementById("fourStar").innerText = reviews.filter(
    (r) => Number(r.rating) === 4
  ).length;
}

// ===================================================
// SEARCH
// ===================================================
document.getElementById("searchReview").addEventListener("keyup", () => {
  const s = document.getElementById("searchReview").value.toLowerCase();

  displayReviews(
    reviews.filter(
      (r) =>
        (r.customer_name && r.customer_name.toLowerCase().includes(s)) ||
        (r.product_name && r.product_name.toLowerCase().includes(s)) ||
        (r.review_text && r.review_text.toLowerCase().includes(s))
    )
  );
});

// ===================================================
// FILTER BY RATING
// ===================================================
document.getElementById("ratingFilter").addEventListener("change", () => {
  const val = document.getElementById("ratingFilter").value;

  if (val === "all") {
    displayReviews(reviews);
    return;
  }

  displayReviews(reviews.filter((r) => String(r.rating) === String(val)));
});

// ===================================================
// VIEW REVIEW
// ===================================================
async function viewReview(id) {
  try {
    const res = await fetch(`${API}/${id}`);
    const result = await res.json();
    const r = result.data;

    if (!r) {
      Swal.fire({
        icon: "error",
        title: "Not Found",
        text: "Review details not found.",
        confirmButtonColor: "#dc3545",
      });
      return;
    }

    document.getElementById("reviewID").innerText = r.review_id;
    document.getElementById("customerName").innerText = r.customer_name;
    document.getElementById("productName").innerText = r.product_name;
    document.getElementById("rating").innerText = "★★★★★"
      .slice(0, r.rating)
      .padEnd(5, "☆");
    document.getElementById("reviewDate").innerText = r.review_date;
    document.getElementById("reviewMessage").value = r.review_text || "";
    document.getElementById("viewModal").style.display = "block";
  } catch (err) {
    console.error("Error viewing review:", err);
    Swal.fire({
      icon: "error",
      title: "Error",
      text: "Unable to load review details.",
      confirmButtonColor: "#dc3545",
    });
  }
}

// ===================================================
// DELETE REVIEW (SweetAlert2 Modal)
// ===================================================
async function deleteReview(id) {
  const confirmation = await Swal.fire({
    title: "Delete Review?",
    text: `Are you sure you want to permanently delete Review ${id}?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc3545",
    cancelButtonColor: "#6c757d",
    confirmButtonText: "Yes, Delete",
    cancelButtonText: "Cancel",
  });

  if (!confirmation.isConfirmed) return;

  try {
    const res = await fetch(`${API}/${id}`, {
      method: "DELETE",
    });
    const result = await res.json();

    if (result.success || res.ok) {
      await Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: `Review ${id} has been removed.`,
        confirmButtonColor: "#198754",
      });
      await loadReviews();
    } else {
      Swal.fire({
        icon: "error",
        title: "Failed",
        text: result.message || "Failed to delete the review.",
        confirmButtonColor: "#dc3545",
      });
    }
  } catch (err) {
    console.error("Error deleting review:", err);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Server error occurred while deleting the review.",
      confirmButtonColor: "#dc3545",
    });
  }
}

// ===================================================
// CLOSE MODAL
// ===================================================
function closeViewModal() {
  document.getElementById("viewModal").style.display = "none";
}

window.onclick = function (e) {
  if (e.target === document.getElementById("viewModal")) {
    closeViewModal();
  }
};

// Initial Load
loadReviews();