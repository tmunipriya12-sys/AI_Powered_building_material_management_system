// 1. Auto-inject universal red pill styling for the logout button
(function injectLogoutStyle() {
  const style = document.createElement("style");
  style.innerHTML = `
    .nav-logout-btn {
      background: #fee2e2 !important;
      color: #dc2626 !important;
      padding: 6px 14px !important;
      border-radius: 20px !important;
      font-weight: 700 !important;
      font-size: 13.5px !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
      text-decoration: none !important;
      transition: all 0.2s ease !important;
      border: 1px solid #fecaca !important;
    }
    .nav-logout-btn:hover {
      background: #dc2626 !important;
      color: #ffffff !important;
      border-color: #dc2626 !important;
    }
    .nav-logout-btn i {
      font-size: 13px !important;
    }
  `;
  document.head.appendChild(style);
})();

// 2. Auto-load SweetAlert2 if missing from the page
(function ensureSweetAlert() {
  if (typeof Swal === "undefined") {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/sweetalert2@11";
    document.head.appendChild(script);
  }
})();

// 3. Global Logout Handler
window.confirmCustomerLogout = function () {
  const performLogout = () => {
    sessionStorage.clear();
    localStorage.clear();
    window.location.href = "../auth/login.html";
  };

  if (typeof Swal === "undefined") {
    if (confirm("Are you sure you want to log out of your account?")) {
      performLogout();
    }
    return;
  }

  Swal.fire({
    title: "Log Out of Your Account?",
    text: "You will need to sign in again to view orders or personal details.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#475569",
    confirmButtonText: "Yes, Log Out",
    cancelButtonText: "Cancel",
    reverseButtons: true
  }).then((result) => {
    if (result.isConfirmed) {
      Swal.fire({
        icon: "success",
        title: "Logged Out",
        text: "You have been signed out successfully.",
        showConfirmButton: false,
        timer: 1000
      }).then(() => {
        performLogout();
      });
    }
  });
};
// Auto-load SweetAlert2 if missing, avoiding CDN breakage
(function ensureSweetAlert() {
  if (typeof Swal === "undefined") {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/sweetalert2@11";
    document.head.appendChild(script);
  }
})();

// Global Logout Handler
window.confirmCustomerLogout = function () {
  const performLogout = () => {
    sessionStorage.clear();
    localStorage.clear();
    // Navigates up from customer/ to root, then into auth/login.html
    window.location.href = "../auth/login.html";
  };

  if (typeof Swal === "undefined") {
    if (confirm("Are you sure you want to log out of your account?")) {
      performLogout();
    }
    return;
  }

  Swal.fire({
    title: "Log Out of Your Account?",
    text: "You will need to sign in again to view orders or personal details.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#475569",
    confirmButtonText: "Yes, Log Out",
    cancelButtonText: "Cancel",
    reverseButtons: true
  }).then((result) => {
    if (result.isConfirmed) {
      Swal.fire({
        icon: "success",
        title: "Logged Out",
        text: "You have been signed out successfully.",
        showConfirmButton: false,
        timer: 1000
      }).then(() => {
        performLogout();
      });
    }
  });
};