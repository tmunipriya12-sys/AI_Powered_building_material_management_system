const CUSTOMERS_API = "http://127.0.0.1:5001/api/customers";
const SETTINGS_API = "http://127.0.0.1:5001/api/settings";

let currentCustomerId = sessionStorage.getItem("customer_id") || "1";

document.addEventListener("DOMContentLoaded", () => {
  loadProfileData();
  loadProfileStats();
  loadCompanyFooter();

  // Handle Form Submit
  const form = document.getElementById("profileForm");
  if (form) {
    form.addEventListener("submit", handleProfileUpdate);
  }

  // Handle Gender Change for Dynamic Avatar
  const genderSelect = document.getElementById("profGender");
  if (genderSelect) {
    genderSelect.addEventListener("change", (e) => updateAvatar(e.target.value));
  }

  // Handle Password Change Modal (Old Password Check)
  const pwdBtn = document.getElementById("changePasswordBtn");
  if (pwdBtn) {
    pwdBtn.addEventListener("click", promptChangePassword);
  }

  // Handle Logout Buttons (Header & Body)
  const navLogout = document.getElementById("navLogoutBtn");
  const cardLogout = document.getElementById("cardLogoutBtn");
  if (navLogout) navLogout.addEventListener("click", handleLogout);
  if (cardLogout) cardLogout.addEventListener("click", handleLogout);
});

// 1. Fetch Profile Data
async function loadProfileData() {
  try {
    const res = await fetch(`${CUSTOMERS_API}/${currentCustomerId}?_t=${Date.now()}`);
    const result = await res.json();

    if (!res.ok || !result.success || !result.data) {
      console.warn("Could not retrieve customer by ID");
      return;
    }

    const c = result.data;
    document.getElementById("cardCustomerName").innerText = c.customer_name || "Valued Customer";
    document.getElementById("profFullName").value = c.customer_name || "";
    document.getElementById("profEmail").value = c.email || sessionStorage.getItem("username") || "customer@snenterprises.com";
    document.getElementById("profPhone").value = c.phone_number || c.phone || "";
    document.getElementById("profAddress").value = c.city || c.location || "";

    const gender = c.gender || "Female";
    document.getElementById("profGender").value = gender;
    updateAvatar(gender);

  } catch (err) {
    console.error("Profile load error:", err);
  }
}

// 2. Avatar Presentation
function updateAvatar(gender) {
  const icon = document.getElementById("avatarIcon");
  const circle = document.getElementById("avatarCircle");
  if (!icon || !circle) return;

  if (gender.toLowerCase() === "male") {
    icon.className = "fa-solid fa-user-tie";
    circle.style.borderColor = "#0b2c6a";
    icon.style.color = "#0b2c6a";
  } else {
    icon.className = "fa-solid fa-user";
    circle.style.borderColor = "#ff9800";
    icon.style.color = "#ff9800";
  }
}

// 3. Fetch Live Summary Stats
async function loadProfileStats() {
  try {
    const res = await fetch(`${CUSTOMERS_API}/${currentCustomerId}/stats?_t=${Date.now()}`);
    const result = await res.json();

    if (result.success && result.data) {
      document.getElementById("statMemberSince").innerText = result.data.member_since;
      document.getElementById("statDeliveries").innerText = result.data.total_deliveries;
      document.getElementById("statReviews").innerText = result.data.reviews_submitted;
      document.getElementById("statCatalog").innerText = result.data.products_viewed;
    }
  } catch (err) {
    console.error("Profile stats fetch error:", err);
  }
}

// 4. Update Profile Details
async function handleProfileUpdate(e) {
  e.preventDefault();

  const name = document.getElementById("profFullName").value.trim();
  const phone = document.getElementById("profPhone").value.trim();
  const gender = document.getElementById("profGender").value;
  const address = document.getElementById("profAddress").value.trim();

  if (!name || !phone) {
    Swal.fire({
      icon: "warning",
      title: "Missing Required Fields",
      text: "Name and Phone number are required.",
      confirmButtonColor: "#0b1536"
    });
    return;
  }

  const payload = {
    customer_name: name,
    phone_number: phone,
    gender: gender,
    city: address
  };

  try {
    const res = await fetch(`${CUSTOMERS_API}/${currentCustomerId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    if (res.ok && result.success) {
      sessionStorage.setItem("customer_name", name);
      document.getElementById("cardCustomerName").innerText = name;
      updateAvatar(gender);

      Swal.fire({
        icon: "success",
        title: "Profile Updated",
        text: "Your personal details have been saved successfully.",
        confirmButtonColor: "#0b1536"
      });
    } else {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Failed to update profile.",
        confirmButtonColor: "#0b1536"
      });
    }
  } catch (err) {
    console.error("Profile update error:", err);
    Swal.fire({
      icon: "error",
      title: "Connection Error",
      text: "Unable to reach server to update details.",
      confirmButtonColor: "#0b1536"
    });
  }
}

// 5. Change Password Modal (Validates Old Password)
async function promptChangePassword() {
  const { value: formValues } = await Swal.fire({
    title: "Change Password",
    html: `
      <div style="text-align: left; font-size: 14px; display: flex; flex-direction: column; gap: 12px; margin-top: 10px;">
        <div>
          <label style="font-weight: 600; color: #0b1536; display: block; margin-bottom: 4px;">Current Password</label>
          <input type="password" id="swalOldPass" class="swal2-input" style="width: 100%; margin: 0; padding: 10px; font-size: 14px;" placeholder="Enter current password" />
        </div>
        <div>
          <label style="font-weight: 600; color: #0b1536; display: block; margin-bottom: 4px;">New Password</label>
          <input type="password" id="swalNewPass" class="swal2-input" style="width: 100%; margin: 0; padding: 10px; font-size: 14px;" placeholder="Minimum 6 characters" />
        </div>
        <div>
          <label style="font-weight: 600; color: #0b1536; display: block; margin-bottom: 4px;">Confirm New Password</label>
          <input type="password" id="swalConfirmPass" class="swal2-input" style="width: 100%; margin: 0; padding: 10px; font-size: 14px;" placeholder="Re-enter new password" />
        </div>
      </div>
    `,
    focusConfirm: false,
    showCancelButton: true,
    confirmButtonText: "Update Password",
    confirmButtonColor: "#0b1536",
    cancelButtonColor: "#64748b",
    preConfirm: () => {
      const oldPass = document.getElementById("swalOldPass").value.trim();
      const newPass = document.getElementById("swalNewPass").value.trim();
      const confirmPass = document.getElementById("swalConfirmPass").value.trim();

      if (!oldPass || !newPass || !confirmPass) {
        Swal.showValidationMessage("Please fill in all three password fields");
        return false;
      }
      if (newPass.length < 6) {
        Swal.showValidationMessage("New password must be at least 6 characters");
        return false;
      }
      if (newPass !== confirmPass) {
        Swal.showValidationMessage("New passwords do not match");
        return false;
      }
      return { old_password: oldPass, new_password: newPass };
    }
  });

  if (formValues) {
    try {
      const res = await fetch(`${CUSTOMERS_API}/${currentCustomerId}/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formValues)
      });
      const result = await res.json();

      if (res.ok && result.success) {
        Swal.fire({
          icon: "success",
          title: "Password Changed",
          text: "Your password has been successfully updated.",
          confirmButtonColor: "#0b1536"
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Failed to Update",
          text: result.message || "Incorrect current password.",
          confirmButtonColor: "#0b1536"
        });
      }
    } catch (err) {
      console.error("Password update error:", err);
      Swal.fire({
        icon: "error",
        title: "Server Error",
        text: "Could not reach server to change password.",
        confirmButtonColor: "#0b1536"
      });
    }
  }
}

// 6. Universal Logout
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
// 7. Dynamic Footer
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
    const email = data.email || contact.support_email || "srinageswara.enterprise@gmail.com";

    if (document.getElementById("footerCompanyName")) document.getElementById("footerCompanyName").innerText = companyName;
    if (document.getElementById("copyCompanyName")) document.getElementById("copyCompanyName").innerText = companyName;
    if (document.getElementById("footerAddress")) document.getElementById("footerAddress").innerText = address;
    if (document.getElementById("footerPhone")) document.getElementById("footerPhone").innerHTML = `<a href="tel:${phone}" style="color:#fff; text-decoration:none;">${phone}</a>`;
    if (document.getElementById("footerEmail")) document.getElementById("footerEmail").innerHTML = `<a href="mailto:${email}" style="color:#fff; text-decoration:none;">${email}</a>`;
  } catch (err) {
    console.error("Footer contact load error:", err);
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