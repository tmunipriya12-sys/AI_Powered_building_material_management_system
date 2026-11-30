const API = "http://127.0.0.1:5001/api/employee/dashboard";

async function loadDashboard() {
  const res = await fetch(API);

  const result = await res.json();

  const d = result.data;

  document.getElementById("todayDeliveries").innerText = d.today_deliveries;
  document.getElementById("pendingOrders").innerText = d.pending_orders;
  document.getElementById("completedDeliveries").innerText = d.completed;
  document.getElementById("assignedDrivers").innerText = d.assigned_drivers;

  loadRecent(d.recent);
  loadTasks(d.pending_tasks);
}

function loadRecent(data) {
  const tbody = document.getElementById("recentTable");

  tbody.innerHTML = "";

  data.forEach((r) => {
    tbody.innerHTML += `
<tr>

<td>${r.delivery_id}</td>

<td>${r.customer_name}</td>

<td>${r.driver_name}</td>

<td>
<span class="status ${r.status.toLowerCase().replace(" ", "")}">
${r.status}
</span>
</td>

</tr>
`;
  });
}

function loadTasks(tasks) {
  const box = document.getElementById("taskList");

  box.innerHTML = "";

  tasks.forEach((t) => {
    box.innerHTML += `
<div class="task">

<div>

<h4>${t.order_id} - ${t.customer_name}</h4>

<p>${t.materials}</p>

</div>

<button onclick="location.href='my-tasks.html'">

Assign Driver

</button>

</div>
`;
  });
}

loadDashboard();

setInterval(loadDashboard, 30000);
