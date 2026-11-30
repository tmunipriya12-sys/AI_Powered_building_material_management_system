// ===============================
// AUTH CONFIGURATION
// ===============================
const AUTH_API = "http://localhost:5001/api/auth";

// ===============================
// LOGIN ROLE SWITCHING
// ===============================

const tabs = document.querySelectorAll(".tab");
const roleInput = document.getElementById("role");
const title = document.getElementById("title");
const subtitle = document.getElementById("subtitle");
const emailInput = document.getElementById("email");
const registerArea = document.getElementById("registerArea");

let selectedRole = "admin";

// Default role
if (roleInput) roleInput.value = "admin";

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    // Remove active class from all buttons
    tabs.forEach((button) => {
      button.classList.remove("active");
    });

    // Add active class to clicked button
    tab.classList.add("active");

    // Get selected role
    selectedRole = tab.dataset.role;
    if (roleInput) roleInput.value = selectedRole;

    // Change UI based on role
    if (selectedRole === "admin") {
      title.innerHTML = "Administrator Login";
      subtitle.innerHTML = "Login using your administrator credentials";
      emailInput.placeholder = "Admin Username";
      if (registerArea) registerArea.style.display = "none";
    } else if (selectedRole === "customer") {
      title.innerHTML = "Customer Login";
      subtitle.innerHTML = "Login to access your customer account";
      emailInput.placeholder = "Email Address";
      if (registerArea) registerArea.style.display = "block";
    } else if (selectedRole === "employee") {
      title.innerHTML = "Employee Login";
      subtitle.innerHTML = "Login to manage assigned tasks";
      emailInput.placeholder = "Employee Email";
      if (registerArea) registerArea.style.display = "none";
    }
  });
});

// ===============================
// FORGOT PASSWORD VERIFICATION & RESET
// ===============================

window.openForgotPassword = async function (event) {
  if (event) event.preventDefault();

  // 1. Prompt User for Registered Email and Phone
  const { value: formValues } = await Swal.fire({
    title: "Verify Identity",
    text: `Enter registered email and phone number to reset your password.`,
    html: `
      <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 15px; text-align: left;">
        <label style="font-size: 13px; font-weight: 600; color: #143A73;">Registered Email</label>
        <input id="swal-input-email" type="email" class="swal2-input" placeholder="e.g. admin@sne.com" style="margin: 0; width: 100%;">
        
        <label style="font-size: 13px; font-weight: 600; color: #143A73;">Registered Phone Number</label>
        <input id="swal-input-phone" type="tel" class="swal2-input" placeholder="e.g. 9876543210" style="margin: 0; width: 100%;">
      </div>
    `,
    focusConfirm: false,
    showCancelButton: true,
    confirmButtonText: "Verify Details",
    confirmButtonColor: "#143A73",
    cancelButtonColor: "#6c757d",
    preConfirm: () => {
      const email = document.getElementById("swal-input-email").value.trim();
      const phone = document.getElementById("swal-input-phone").value.trim();

      if (!email || !phone) {
        Swal.showValidationMessage("Please enter both email and phone number.");
        return false;
      }
      // Pass selectedRole so backend knows which table to check
      return { email, phone, role: selectedRole };
    },
  });

  if (!formValues) return;

  // 2. Validate with Backend
  Swal.fire({
    title: "Verifying...",
    allowOutsideClick: false,
    didOpen: () => Swal.showLoading(),
  });

  try {
    const res = await fetch(`${AUTH_API}/verify-reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formValues),
    });

    const result = await res.json();

    if (!result.success) {
      Swal.fire({
        icon: "error",
        title: "Verification Failed",
        text: result.message || "Verification failed due to mismatched email and phone number.",
        confirmButtonColor: "#143A73",
      });
      return;
    }

    // 3. Matched: Open New Password Dialog (pass role and the returned user_id)
    promptNewPassword(result.user_id, result.role || selectedRole);

  } catch (err) {
    console.error("Verification error:", err);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Unable to verify credentials. Please ensure backend is running.",
      confirmButtonColor: "#143A73",
    });
  }
};

async function promptNewPassword(userId, role) {
  const { value: newPassword } = await Swal.fire({
    title: "Set New Password",
    text: "Details verified! Please enter your new password.",
    html: `
      <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 15px; text-align: left;">
        <label style="font-size: 13px; font-weight: 600; color: #143A73;">New Password</label>
        <input id="swal-new-password" type="password" class="swal2-input" placeholder="Minimum 6 characters" style="margin: 0; width: 100%;">
        
        <label style="font-size: 13px; font-weight: 600; color: #143A73;">Confirm New Password</label>
        <input id="swal-confirm-password" type="password" class="swal2-input" placeholder="Repeat new password" style="margin: 0; width: 100%;">
      </div>
    `,
    focusConfirm: false,
    showCancelButton: true,
    confirmButtonText: "Update Password",
    confirmButtonColor: "#198754",
    cancelButtonColor: "#6c757d",
    preConfirm: () => {
      const p1 = document.getElementById("swal-new-password").value;
      const p2 = document.getElementById("swal-confirm-password").value;

      if (!p1 || !p2) {
        Swal.showValidationMessage("Please fill in both password fields.");
        return false;
      }
      if (p1.length < 6) {
        Swal.showValidationMessage("Password must be at least 6 characters long.");
        return false;
      }
      if (p1 !== p2) {
        Swal.showValidationMessage("Passwords do not match.");
        return false;
      }
      return p1;
    },
  });

  if (!newPassword) return;

  // 4. Update Password in Database
  try {
    const res = await fetch(`${AUTH_API}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        role: role,
        new_password: newPassword,
      }),
    });

    const result = await res.json();

    if (result.success) {
      await Swal.fire({
        icon: "success",
        title: "Password Updated",
        text: "Your password has been reset and securely hashed. Please log in with your new credentials.",
        confirmButtonColor: "#143A73",
      });
    } else {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Failed to update password.",
        confirmButtonColor: "#143A73",
      });
    }
  } catch (err) {
    console.error("Password reset error:", err);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Server error occurred while updating password.",
      confirmButtonColor: "#143A73",
    });
  }
}
// ===============================
// LOGIN FORM SUBMISSION
// ===============================

const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    Swal.fire({
      icon: "warning",
      title: "Missing Details",
      text: "Please enter both email and password.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  const loginData = {
    role: selectedRole,
    email: email,
    password: password,
  };

  try {
    const response = await fetch(`${AUTH_API}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(loginData),
    });

    const result = await response.json();

    if (response.ok && result.success) {
      const user = result.user || {};

      // Store Role & Username
      sessionStorage.setItem("role", selectedRole);
      sessionStorage.setItem("username", email);

      // Store user-specific IDs for dashboards
      if (selectedRole === "customer" && user.customer_id) {
        sessionStorage.setItem("customer_id", user.customer_id);
      } else if (selectedRole === "employee" && user.employee_id) {
        sessionStorage.setItem("employee_id", user.employee_id);
      }

      // Success Popup
      await Swal.fire({
        icon: "success",
        title: "Login Successful",
        text: `Welcome back, ${user.customer_name || user.employee_name || user.username || "User"}!`,
        timer: 1400,
        showConfirmButton: false,
      });

      // Redirect based on role
      if (selectedRole === "admin") {
        window.location.href = "../admin/admin-dashboard.html";
      } else if (selectedRole === "customer") {
        window.location.href = "../customer/customer-dashboard.html";
      } else if (selectedRole === "employee") {
        window.location.href = "../employee/employee-dashboard.html";
      }
    } else {
      Swal.fire({
        icon: "error",
        title: "Authentication Failed",
        text: result.message || "Invalid Email or Password",
        confirmButtonColor: "#0b1536",
      });
    }
  } catch (error) {
    console.error("Login Error:", error);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Cannot connect to server. Please verify your backend is running on port 5001.",
      confirmButtonColor: "#0b1536",
    });
  }
});