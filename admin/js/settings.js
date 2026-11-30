const API_BASE = "http://127.0.0.1:5001/api";

document.addEventListener("DOMContentLoaded", function () {
  setupTabs();
  setupForms();
  setupPasswordControls();
  loadSettings();
});

// Tab Navigation
function setupTabs() {
  const tabs = document.querySelectorAll(".settings-tab");
  const panels = document.querySelectorAll(".settings-panel");

  tabs.forEach((tab) => {
    tab.addEventListener("click", function () {
      const target = this.dataset.tab;

      tabs.forEach((t) => t.classList.remove("active"));
      panels.forEach((p) => p.classList.remove("active"));

      this.classList.add("active");
      const panel = document.getElementById(`panel-${target}`);
      if (panel) panel.classList.add("active");
    });
  });
}

// Load Settings from Backend
async function loadSettings() {
  try {
    const response = await fetch(`${API_BASE}/settings?_t=${Date.now()}`);
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load settings.");
    }

    loadCompanySettings(data.company);
    loadContactSettings(data.contact);
  } catch (error) {
    console.error("Settings loading error:", error);
  }
}

function loadCompanySettings(data) {
  if (!data) return;

  const adminNameVal = data.admin_name || "";
  setValue("adminNameInput", adminNameVal);

  const topbarName = document.getElementById("topbarAdminName");
  if (topbarName && adminNameVal) {
    topbarName.textContent = adminNameVal;
  }

  setValue("companyName", data.company_name);
  setValue("companyAddress", data.address);
  setValue("companyWebsite", data.website);
  setValue("companyCurrency", data.currency || "INR");

  if (data.logo) {
    const preview = document.getElementById("logoPreview");
    if (preview) {
      preview.src = data.logo.startsWith("http") || data.logo.startsWith("../")
        ? data.logo
        : `../images/${data.logo}`;
    }
  }
}

function loadContactSettings(data) {
  if (!data) return;
  setValue("primaryPhone", data.primary_phone);
  setValue("secondaryPhone", data.secondary_phone);
  setValue("supportEmail", data.support_email);
}

// Save Contact Info
async function saveContactSettings(event) {
  event.preventDefault();

  const phone1Val = getValue("primaryPhone");
  const phone2Val = getValue("secondaryPhone");
  const emailVal = getValue("supportEmail");

  if (!phone1Val) {
    Swal.fire({
      icon: "warning",
      title: "Primary Phone Required",
      text: "Please provide a valid primary phone number.",
      confirmButtonColor: "#143A73",
      confirmButtonText: "OK",
    });
    return;
  }

  const payload = {
    primary_phone: phone1Val,
    secondary_phone: phone2Val || null,
    support_email: emailVal || null,
  };

  try {
    const response = await fetch(`${API_BASE}/settings/contact`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (response.ok && result.success) {
      Swal.fire({
        icon: "success",
        title: "Saved Successfully!",
        text: "Both contact numbers have been updated.",
        confirmButtonColor: "#198754",
        confirmButtonText: "Done",
      });
      loadSettings();
    } else {
      Swal.fire({
        icon: "error",
        title: "Save Failed",
        text: result.message || "Failed to update contact details.",
        confirmButtonColor: "#dc3545",
        confirmButtonText: "OK",
      });
    }
  } catch (err) {
    console.error("Save contact error:", err);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Cannot connect to server. Ensure Flask app.py is running.",
      confirmButtonColor: "#dc3545",
      confirmButtonText: "OK",
    });
  }
}

// Setup Form Listeners
function setupForms() {
  const logoInput = document.getElementById("companyLogo");
  if (logoInput) {
    logoInput.addEventListener("change", function () {
      const file = this.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = function (e) {
          const preview = document.getElementById("logoPreview");
          if (preview) preview.src = e.target.result;
        };
        reader.readAsDataURL(file);
      }
    });
  }

  const companyForm = document.getElementById("companyForm");
  if (companyForm) companyForm.addEventListener("submit", saveCompanySettings);

  const contactForm = document.getElementById("contactForm");
  if (contactForm) contactForm.addEventListener("submit", saveContactSettings);

  const passwordForm = document.getElementById("passwordForm");
  if (passwordForm) passwordForm.addEventListener("submit", changePassword);
}

// Save Company Information (Multipart Form Data)
async function saveCompanySettings(event) {
  event.preventDefault();

  const formData = new FormData();
  formData.append("admin_name", getValue("adminNameInput"));
  formData.append("company_name", getValue("companyName"));
  formData.append("address", getValue("companyAddress"));
  formData.append("website", getValue("companyWebsite"));
  formData.append("currency", getValue("companyCurrency"));

  const logoFile = document.getElementById("companyLogo")?.files[0];
  if (logoFile) {
    formData.append("logo", logoFile);
  }

  try {
    const res = await fetch(`${API_BASE}/settings/company`, {
      method: "POST",
      body: formData,
    });
    const result = await res.json();

    if (res.ok && result.success) {
      Swal.fire({
        icon: "success",
        title: "Saved Successfully!",
        text: "Company details updated successfully.",
        confirmButtonColor: "#198754",
        confirmButtonText: "Done",
      });
      loadSettings();
    } else {
      Swal.fire({
        icon: "error",
        title: "Save Failed",
        text: result.message || "Failed to update company information.",
        confirmButtonColor: "#dc3545",
        confirmButtonText: "OK",
      });
    }
  } catch (err) {
    console.error("Save company error:", err);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Cannot connect to server. Ensure Flask app.py is running.",
      confirmButtonColor: "#dc3545",
      confirmButtonText: "OK",
    });
  }
}

// Save Contact Info
async function saveContactSettings(event) {
  event.preventDefault();

  const phoneVal = getValue("primaryPhone");
  const emailVal = getValue("supportEmail");

  if (!phoneVal) {
    Swal.fire({
      icon: "warning",
      title: "Phone Required",
      text: "Please provide a valid primary phone number.",
      confirmButtonColor: "#143A73",
      confirmButtonText: "OK",
    });
    return;
  }

  const payload = {
    primary_phone: phoneVal,
    support_email: emailVal || null,
  };

  try {
    const response = await fetch(`${API_BASE}/settings/contact`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (response.ok && result.success) {
      Swal.fire({
        icon: "success",
        title: "Saved Successfully!",
        text: "Contact details have been updated in the database.",
        confirmButtonColor: "#198754",
        confirmButtonText: "Done",
      });
      loadSettings();
    } else {
      Swal.fire({
        icon: "error",
        title: "Save Failed",
        text: result.message || "Failed to update contact details.",
        confirmButtonColor: "#dc3545",
        confirmButtonText: "OK",
      });
    }
  } catch (err) {
    console.error("Save contact error:", err);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Cannot connect to server. Ensure Flask app.py is running.",
      confirmButtonColor: "#dc3545",
      confirmButtonText: "OK",
    });
  }
}

// Change Password
async function changePassword(event) {
  event.preventDefault();

  const currentPassword = getValue("currentPassword");
  const newPassword = getValue("newPassword");
  const confirmPassword = getValue("confirmPassword");

  if (!currentPassword || !newPassword) {
    Swal.fire({
      icon: "warning",
      title: "Missing Fields",
      text: "Please enter your current and new password.",
      confirmButtonColor: "#143A73",
      confirmButtonText: "OK",
    });
    return;
  }

  if (newPassword !== confirmPassword) {
    Swal.fire({
      icon: "error",
      title: "Mismatch",
      text: "New password and confirm password do not match.",
      confirmButtonColor: "#dc3545",
      confirmButtonText: "OK",
    });
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/settings/password`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      Swal.fire({
        icon: "success",
        title: "Password Changed",
        text: "Administrator password updated successfully.",
        confirmButtonColor: "#198754",
        confirmButtonText: "Done",
      });
      document.getElementById("passwordForm").reset();
    } else {
      Swal.fire({
        icon: "error",
        title: "Failed",
        text: data.message || "Current password incorrect.",
        confirmButtonColor: "#dc3545",
        confirmButtonText: "OK",
      });
    }
  } catch (error) {
    console.error("Password update error:", error);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Server error occurred while updating password.",
      confirmButtonColor: "#dc3545",
      confirmButtonText: "OK",
    });
  }
}

// Helpers
function setupPasswordControls() {
  document.querySelectorAll(".toggle-visibility").forEach((button) => {
    button.addEventListener("click", function () {
      const targetId = this.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;

      if (input.type === "password") {
        input.type = "text";
        this.innerHTML = '<i class="fa-solid fa-eye-slash"></i>';
      } else {
        input.type = "password";
        this.innerHTML = '<i class="fa-solid fa-eye"></i>';
      }
    });
  });
}

function getValue(id) {
  const element = document.getElementById(id);
  return element ? element.value.trim() : "";
}

function setValue(id, value) {
  const element = document.getElementById(id);
  if (element && value !== undefined && value !== null) {
    element.value = value;
  }
}