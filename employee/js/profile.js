const EMPLOYEE_ID = 1;
const API = "http://127.0.0.1:5001/api/employee/profile";

// Toggle Show/Hide Password Eye Feature
function toggleEye(inputId, icon) {
  const input = document.getElementById(inputId);
  if (!input) return;

  if (input.type === "password") {
    input.type = "text";
    icon.classList.remove("fa-eye");
    icon.classList.add("fa-eye-slash");
  } else {
    input.type = "password";
    icon.classList.remove("fa-eye-slash");
    icon.classList.add("fa-eye");
  }
}

async function loadProfile() {
  try {
    const res = await fetch(`${API}/${EMPLOYEE_ID}`);
    const result = await res.json();

    if (!result.success || !result.data) return;

    const e = result.data;
    document.getElementById("empName").innerText = e.employee_name || "Employee";
    document.getElementById("empDept").innerText = e.department || "Sales Executive";
    document.getElementById("empID").innerText = `EMP-00${e.employee_id}`;
    document.getElementById("empPhone").innerText = e.phone || "-";
    document.getElementById("empEmail").innerText = e.email || "-";
    document.getElementById("empAddress").innerText = e.address || "-";
    document.getElementById("empJoin").innerText = e.joining_date || "-";
  } catch (err) {
    console.error("Error loading profile details:", err);
  }
}

async function changePassword() {
  const current = document.getElementById("currentPass").value;
  const newPass = document.getElementById("newPass").value;
  const confirm = document.getElementById("confirmPass").value;

  if (newPass !== confirm) {
    if (window.Swal) {
      Swal.fire({
        icon: "warning",
        title: "Mismatch",
        text: "New Password and Confirm Password do not match.",
        confirmButtonColor: "#0b1536",
      });
    } else {
      alert("New Password and Confirm Password do not match.");
    }
    return;
  }

  try {
    const res = await fetch(`${API}/password/${EMPLOYEE_ID}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        current_password: current,
        new_password: newPass,
      }),
    });

    const result = await res.json();

    if (result.success) {
      if (window.Swal) {
        Swal.fire({
          icon: "success",
          title: "Password Updated",
          text: result.message,
          confirmButtonColor: "#0b1536",
        });
      } else {
        alert(result.message);
      }

      document.getElementById("currentPass").value = "";
      document.getElementById("newPass").value = "";
      document.getElementById("confirmPass").value = "";
    } else {
      if (window.Swal) {
        Swal.fire({
          icon: "error",
          title: "Update Failed",
          text: result.message,
          confirmButtonColor: "#0b1536",
        });
      } else {
        alert(result.message);
      }
    }
  } catch (err) {
    console.error("Error updating password:", err);
    if (window.Swal) {
      Swal.fire({
        icon: "error",
        title: "Server Error",
        text: "Could not connect to the server.",
      });
    } else {
      alert("Server error occurred while updating password.");
    }
  }
}

loadProfile();
