const EMPLOYEE_API = "http://127.0.0.1:5001/api/employees";
const DRIVER_API = "http://127.0.0.1:5001/api/drivers";

let employees = [];
let drivers = [];

// =====================================================
// LOAD PAGE DATA
// =====================================================
document.addEventListener("DOMContentLoaded", function () {
  loadEmployees();
  loadDrivers();
});

// =====================================================
// LOAD EMPLOYEES
// =====================================================
async function loadEmployees() {
  try {
    const response = await fetch(EMPLOYEE_API + "?_t=" + Date.now());
    const result = await response.json();

    if (!result.success) {
      throw new Error(result.message || "Unable to load employees");
    }

    employees = result.data || [];
    displayEmployees(employees);
    updateEmployeeCards();
  } catch (error) {
    console.error("Employee loading error:", error);
    document.getElementById("employeeTableBody").innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: #dc2626; padding: 20px;">
          <i class="fa-solid fa-triangle-exclamation"></i> Unable to load employees.
        </td>
      </tr>
    `;
  }
}

// =====================================================
// DISPLAY EMPLOYEES (ICON BUTTONS)
// =====================================================
function displayEmployees(employeeList) {
  const tableBody = document.getElementById("employeeTableBody");
  tableBody.innerHTML = "";

  if (!employeeList || employeeList.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: #64748b; padding: 25px;">
          No employees found.
        </td>
      </tr>
    `;
    return;
  }

  employeeList.forEach((employee) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td><strong>${employee.employee_id}</strong></td>
      <td>${employee.employee_name}</td>
      <td>${employee.department}</td>
      <td>${employee.phone}</td>
      <td>${employee.email || "-"}</td>
      <td class="${employee.status === "Active" ? "active-status" : "inactive-status"}">
        ${employee.status}
      </td>
      <td>
        <div class="action-btn-group">
          <button class="action-btn btn-blue" title="View Employee" onclick="openEmployee('${employee.employee_id}')">
            <i class="fa-solid fa-eye"></i>
          </button>
          <button class="action-btn btn-amber" title="Edit Employee" onclick="openEditEmployee('${employee.employee_id}')">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="action-btn btn-red" title="Deactivate Employee" onclick="removeEmployee('${employee.employee_id}')">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </td>
    `;

    tableBody.appendChild(row);
  });
}

// =====================================================
// UPDATE EMPLOYEE CARDS
// =====================================================
function updateEmployeeCards() {
  const total = employees.length;
  const salesExecutives = employees.filter((e) => e.department === "Sales Executive").length;
  const active = employees.filter((e) => e.status === "Active").length;

  if (document.getElementById("totalEmployees")) document.getElementById("totalEmployees").innerText = total;
  if (document.getElementById("totalSalesExecutives")) document.getElementById("totalSalesExecutives").innerText = salesExecutives;
  if (document.getElementById("activeEmployees")) document.getElementById("activeEmployees").innerText = active;
  if (document.getElementById("totalDrivers")) document.getElementById("totalDrivers").innerText = drivers.length;
}

// =====================================================
// VIEW EMPLOYEE
// =====================================================
async function openEmployee(employeeID) {
  try {
    const response = await fetch(`${EMPLOYEE_API}/${employeeID}?_t=${Date.now()}`);
    const result = await response.json();

    if (!result.success || !result.data) {
      Swal.fire({
        icon: "error",
        title: "Not Found",
        text: result.message || "Unable to fetch employee details.",
        confirmButtonColor: "#0b2c6a"
      });
      return;
    }

    const employee = result.data;
    const modal = document.getElementById("employeeModal");

    if (modal) {
      document.getElementById("empID").innerText = employee.employee_id;
      document.getElementById("empName").innerText = employee.employee_name;
      document.getElementById("empDept").innerText = employee.department;
      document.getElementById("empPhone").innerText = employee.phone;
      document.getElementById("empEmail").innerText = employee.email || "-";
      document.getElementById("empStatus").innerText = employee.status;
      modal.style.display = "block";
    } else {
      Swal.fire({
        title: employee.employee_name,
        html: `
          <div style="text-align: left; font-size: 14.5px; line-height: 2;">
            <p><strong>Employee ID:</strong> ${employee.employee_id}</p>
            <p><strong>Department:</strong> ${employee.department}</p>
            <p><strong>Phone:</strong> ${employee.phone}</p>
            <p><strong>Email:</strong> ${employee.email || "-"}</p>
            <p><strong>Status:</strong> ${employee.status}</p>
          </div>
        `,
        icon: "info",
        confirmButtonColor: "#0b2c6a"
      });
    }
  } catch (error) {
    console.error(error);
    Swal.fire({
      icon: "error",
      title: "Error",
      text: "Unable to load employee details.",
      confirmButtonColor: "#0b2c6a"
    });
  }
}

function closeEmployee() {
  const modal = document.getElementById("employeeModal");
  if (modal) modal.style.display = "none";
}

// =====================================================
// EDIT EMPLOYEE
// =====================================================
function openEditEmployee(employeeID) {
  const employee = employees.find((e) => String(e.employee_id) === String(employeeID));

  if (!employee) {
    Swal.fire({
      icon: "warning",
      title: "Not Found",
      text: "Employee not found.",
      confirmButtonColor: "#0b2c6a"
    });
    return;
  }

  document.getElementById("editEmployeeID").value = employee.employee_id;
  document.getElementById("editEmployeeName").value = employee.employee_name;
  document.getElementById("editEmployeeDepartment").value = employee.department;
  document.getElementById("editEmployeePhone").value = employee.phone;
  document.getElementById("editEmployeeEmail").value = employee.email || "";
  document.getElementById("editEmployeeStatus").value = employee.status || "Active";

  document.getElementById("editEmployeeModal").style.display = "block";
}

function closeEditEmployee() {
  const modal = document.getElementById("editEmployeeModal");
  if (modal) modal.style.display = "none";
}

// =====================================================
// SAVE EMPLOYEE
// =====================================================
async function saveEmployee() {
  const employeeID = document.getElementById("editEmployeeID").value;
  const data = {
    employee_name: document.getElementById("editEmployeeName").value.trim(),
    department: document.getElementById("editEmployeeDepartment").value,
    phone: document.getElementById("editEmployeePhone").value.trim(),
    email: document.getElementById("editEmployeeEmail").value.trim(),
    status: document.getElementById("editEmployeeStatus").value
  };

  if (!data.employee_name || !data.phone) {
    Swal.fire({
      icon: "warning",
      title: "Missing Fields",
      text: "Name and phone number are required.",
      confirmButtonColor: "#0b2c6a"
    });
    return;
  }

  try {
    const response = await fetch(`${EMPLOYEE_API}/${employeeID}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!result.success) {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Unable to update employee.",
        confirmButtonColor: "#0b2c6a"
      });
      return;
    }

    closeEditEmployee();
    await Swal.fire({
      icon: "success",
      title: "Updated!",
      text: "Employee updated successfully.",
      timer: 1300,
      showConfirmButton: false
    });
    await loadEmployees();
  } catch (error) {
    console.error(error);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Unable to update employee.",
      confirmButtonColor: "#0b2c6a"
    });
  }
}

// =====================================================
// REMOVE / DEACTIVATE EMPLOYEE
// =====================================================
function removeEmployee(employeeID) {
  // Look up employee name from existing in-memory array
  const emp = employees.find(
    (e) => String(e.employee_id) === String(employeeID)
  );
  const displayName = emp ? `${emp.employee_name} (employee id ${employeeID})` : `Employee ${employeeID}`;

  Swal.fire({
    title: "Deactivate Employee?",
    text: `Do you really want to deactivate ${displayName}?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#64748b",
    confirmButtonText: "Yes, Deactivate",
    cancelButtonText: "Cancel",
    reverseButtons: true
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        const response = await fetch(`${EMPLOYEE_API}/${employeeID}`, {
          method: "DELETE"
        });
        const resData = await response.json();

        if (!resData.success) {
          Swal.fire({
            icon: "error",
            title: "Error",
            text: resData.message || "Unable to deactivate employee.",
            confirmButtonColor: "#0b2c6a"
          });
          return;
        }

        await Swal.fire({
          icon: "success",
          title: "Deactivated",
          text: `${displayName} has been deactivated.`,
          timer: 1500,
          showConfirmButton: false
        });
        await loadEmployees();
      } catch (error) {
        console.error("Deactivate error:", error);
        Swal.fire({
          icon: "error",
          title: "Network Error",
          text: "Unable to reach server to deactivate employee.",
          confirmButtonColor: "#0b2c6a"
        });
      }
    }
  });
}

// =====================================================
// SEARCH & FILTER EMPLOYEES
// =====================================================
function searchEmployee() {
  const value = document.getElementById("searchEmployee").value.toLowerCase().trim();
  const filtered = employees.filter((employee) => {
    return (
      String(employee.employee_id).toLowerCase().includes(value) ||
      String(employee.employee_name).toLowerCase().includes(value) ||
      String(employee.department).toLowerCase().includes(value) ||
      String(employee.phone).toLowerCase().includes(value) ||
      String(employee.email || "").toLowerCase().includes(value)
    );
  });
  displayEmployees(filtered);
}

function filterEmployees() {
  const value = document.getElementById("departmentFilter").value;
  if (value === "All") {
    displayEmployees(employees);
    return;
  }
  const filtered = employees.filter((employee) => employee.department === value);
  displayEmployees(filtered);
}

// =====================================================
// LOAD DRIVERS
// =====================================================
async function loadDrivers() {
  try {
    const response = await fetch(DRIVER_API + "?_t=" + Date.now());
    const result = await response.json();

    if (!result.success) {
      throw new Error(result.message || "Unable to load drivers");
    }

    drivers = result.data || [];
    displayDrivers(drivers);
    updateEmployeeCards();
  } catch (error) {
    console.error("Driver loading error:", error);
    document.getElementById("driverTableBody").innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: #dc2626; padding: 20px;">
          <i class="fa-solid fa-triangle-exclamation"></i> Unable to load drivers.
        </td>
      </tr>
    `;
  }
}

// =====================================================
// DISPLAY DRIVERS (ICON BUTTONS)
// =====================================================
function displayDrivers(driverList) {
  const tableBody = document.getElementById("driverTableBody");
  tableBody.innerHTML = "";

  if (!driverList || driverList.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: #64748b; padding: 25px;">
          No drivers found.
        </td>
      </tr>
    `;
    return;
  }

  driverList.forEach((driver) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td><strong>${driver.driver_id}</strong></td>
      <td>${driver.driver_name}</td>
      <td>${driver.phone_number}</td>
      <td class="${driver.status === "Active" ? "active-status" : "inactive-status"}">
        ${driver.status}
      </td>
      <td>
        <div class="action-btn-group">
          <button class="action-btn btn-blue" title="View Driver" onclick="viewDriver('${driver.driver_id}')">
            <i class="fa-solid fa-eye"></i>
          </button>
          <button class="action-btn btn-amber" title="Edit Driver" onclick="openEditDriver('${driver.driver_id}')">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="action-btn btn-red" title="Delete Driver" onclick="removeDriver('${driver.driver_id}')">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </td>
    `;

    tableBody.appendChild(row);
  });
}

// =====================================================
// ADD DRIVER
// =====================================================
function openAddDriverModal() {
  document.getElementById("driverID").value = "";
  document.getElementById("driverName").value = "";
  document.getElementById("driverPhone").value = "";
  document.getElementById("driverModal").style.display = "block";
}

function closeDriverModal() {
  const modal = document.getElementById("driverModal");
  if (modal) modal.style.display = "none";
}

async function addDriver() {
  const driver_id = document.getElementById("driverID").value.trim();
  const driver_name = document.getElementById("driverName").value.trim();
  const phone_number = document.getElementById("driverPhone").value.trim();

  if (!driver_id || !driver_name || !phone_number) {
    Swal.fire({
      icon: "warning",
      title: "Missing Fields",
      text: "Driver ID, name, and phone number are required.",
      confirmButtonColor: "#0b2c6a"
    });
    return;
  }

  const payload = {
    driver_id: driver_id,
    driver_name: driver_name,
    phone_number: phone_number,
    status: "Active"
  };

  try {
    const response = await fetch(DRIVER_API + "/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!result.success) {
      Swal.fire({
        icon: "error",
        title: "Failed to Add",
        text: result.message || "Unable to add driver.",
        confirmButtonColor: "#0b2c6a"
      });
      return;
    }

    closeDriverModal();
    await Swal.fire({
      icon: "success",
      title: "Driver Added!",
      text: "New driver has been registered.",
      timer: 1300,
      showConfirmButton: false
    });
    await loadDrivers();
  } catch (error) {
    console.error("Add driver error:", error);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Unable to add driver.",
      confirmButtonColor: "#0b2c6a"
    });
  }
}

// =====================================================
// VIEW DRIVER
// =====================================================
function viewDriver(driverID) {
  const driver = drivers.find((d) => String(d.driver_id) === String(driverID));

  if (!driver) {
    Swal.fire({
      icon: "warning",
      title: "Not Found",
      text: "Driver not found.",
      confirmButtonColor: "#0b2c6a"
    });
    return;
  }

  Swal.fire({
    title: driver.driver_name,
    html: `
      <div style="text-align: left; font-size: 14.5px; line-height: 2;">
        <p><strong>Driver ID:</strong> ${driver.driver_id}</p>
        <p><strong>Phone Number:</strong> ${driver.phone_number}</p>
        <p><strong>Current Status:</strong> ${driver.status}</p>
      </div>
    `,
    icon: "info",
    confirmButtonColor: "#0b2c6a"
  });
}

// =====================================================
// EDIT DRIVER
// =====================================================
function openEditDriver(driverID) {
  const driver = drivers.find((d) => String(d.driver_id) === String(driverID));

  if (!driver) {
    Swal.fire({
      icon: "warning",
      title: "Not Found",
      text: "Driver not found.",
      confirmButtonColor: "#0b2c6a"
    });
    return;
  }

  document.getElementById("editDriverID").value = driver.driver_id;
  document.getElementById("editDriverName").value = driver.driver_name;
  document.getElementById("editDriverPhone").value = driver.phone_number;
  document.getElementById("editDriverStatus").value = driver.status || "Active";

  document.getElementById("editDriverModal").style.display = "block";
}

function closeEditDriverModal() {
  const modal = document.getElementById("editDriverModal");
  if (modal) modal.style.display = "none";
}

async function saveDriver() {
  const driverID = document.getElementById("editDriverID").value;
  const data = {
    driver_name: document.getElementById("editDriverName").value.trim(),
    phone_number: document.getElementById("editDriverPhone").value.trim(),
    status: document.getElementById("editDriverStatus").value
  };

  if (!data.driver_name || !data.phone_number) {
    Swal.fire({
      icon: "warning",
      title: "Missing Fields",
      text: "Driver name and phone number are required.",
      confirmButtonColor: "#0b2c6a"
    });
    return;
  }

  try {
    const response = await fetch(`${DRIVER_API}/${driverID}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!result.success) {
      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: result.message || "Unable to update driver.",
        confirmButtonColor: "#0b2c6a"
      });
      return;
    }

    closeEditDriverModal();
    await Swal.fire({
      icon: "success",
      title: "Updated!",
      text: "Driver record updated successfully.",
      timer: 1300,
      showConfirmButton: false
    });
    await loadDrivers();
  } catch (error) {
    console.error("Save driver error:", error);
    Swal.fire({
      icon: "error",
      title: "Network Error",
      text: "Unable to update driver.",
      confirmButtonColor: "#0b2c6a"
    });
  }
}

// =====================================================
// REMOVE DRIVER
// =====================================================
function removeDriver(driverID) {
  const driver = drivers.find(
    (d) => String(d.driver_id) === String(driverID)
  );
  const displayName = driver ? `${driver.driver_name} (driver id ${driverID})` : `Driver ${driverID}`;

  Swal.fire({
    title: "Permanently Delete Driver?",
    text: `Do you really want to remove ${displayName} from the database?`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#dc2626",
    cancelButtonColor: "#64748b",
    confirmButtonText: "Yes, Delete Permanently",
    cancelButtonText: "Cancel",
    reverseButtons: true
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        const response = await fetch(`${DRIVER_API}/${driverID}`, {
          method: "DELETE"
        });
        const resData = await response.json();

        if (!resData.success) {
          Swal.fire({
            icon: "error",
            title: "Delete Failed",
            text: resData.message || "Unable to delete driver.",
            confirmButtonColor: "#0b2c6a"
          });
          return;
        }

        await Swal.fire({
          icon: "success",
          title: "Deleted!",
          text: `${displayName} has been permanently removed.`,
          timer: 1500,
          showConfirmButton: false
        });
        await loadDrivers();
      } catch (error) {
        console.error("Driver delete error:", error);
        Swal.fire({
          icon: "error",
          title: "Network Error",
          text: "Unable to delete driver.",
          confirmButtonColor: "#0b2c6a"
        });
      }
    }
  });
}

// =====================================================
// SEARCH DRIVERS
// =====================================================
function searchDriver() {
  const value = document.getElementById("searchDriver").value.toLowerCase().trim();
  const filtered = drivers.filter((driver) => {
    return (
      String(driver.driver_id).toLowerCase().includes(value) ||
      String(driver.driver_name).toLowerCase().includes(value) ||
      String(driver.phone_number).toLowerCase().includes(value)
    );
  });
  displayDrivers(filtered);
}

// =====================================================
// CLOSE MODALS WHEN CLICKING OUTSIDE
// =====================================================
window.onclick = function (event) {
  const modals = [
    document.getElementById("employeeModal"),
    document.getElementById("editEmployeeModal"),
    document.getElementById("driverModal"),
    document.getElementById("editDriverModal")
  ];

  modals.forEach((modal) => {
    if (modal && event.target === modal) {
      modal.style.display = "none";
    }
  });
};