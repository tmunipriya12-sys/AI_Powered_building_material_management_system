const API = "http://127.0.0.1:5001/api/deliveries";

const urlParams = new URLSearchParams(window.location.search);
const deliveryId = urlParams.get("id") || "DEL1001";

async function loadDetails() {
  try {
    const res = await fetch(`${API}/employee/${deliveryId}`);
    const result = await res.json();

    if (!result.success || !result.data) {
      if (window.Swal) {
        Swal.fire({
          icon: "error",
          title: "Oops...",
          text: "Delivery not found!",
        });
      } else {
        alert("Delivery not found!");
      }
      return;
    }

    const d = result.data;

    // Header & Info Details
    document.getElementById("deliveryID").innerText = d.delivery_id;
    document.getElementById("customer").innerText = d.customer_name;
    document.getElementById("phone").innerText = d.phone;
    document.getElementById("address").innerText = d.address;
    document.getElementById("driver").innerText = d.driver_name;
    document.getElementById("vehicle").innerText = d.vehicle_number;

    // Optional ETA display
    const etaMatch = d.notes ? d.notes.match(/ETA:\s*(\d+)/i) : null;
    document.getElementById("etaVal").innerText = etaMatch
      ? `${etaMatch[1]} Minutes`
      : "--";

    // Materials Table
    const mBody = document.getElementById("materialsBody");
    mBody.innerHTML = (d.items || [])
      .map(
        (m) => `
      <tr>
        <td>${m.material}</td>
        <td>${m.quantity}</td>
        <td>${m.unit}</td>
      </tr>
    `,
      )
      .join("");

    // Timeline Rendering
    renderTimeline(d.delivery_date, d.delivery_time, d.timeline_history || []);
  } catch (err) {
    console.error("Error fetching delivery details:", err);
  }
}

function renderTimeline(scheduledDate, defaultTime, history) {
  const container = document.getElementById("timelineList");
  let html = "";

  const formatDateLabel = (dateStr) => {
    if (!dateStr) return "Today";
    const dt = new Date(dateStr);
    return dt.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // 1. Initial Date Header at the beginning
  let lastSeenDate =
    history.length > 0 ? history[0].update_date : scheduledDate;
  const initialDateDisplay =
    history.length > 0
      ? history[0].display_date
      : formatDateLabel(scheduledDate);

  html += `
    <div class="timeline-date-divider">
      <span><i class="fa-regular fa-calendar"></i> ${initialDateDisplay}</span>
    </div>
  `;

  // 2. Initial Step: Order Confirmed
  const baseTime =
    history.length > 0 ? history[0].time_formatted : defaultTime || "8:00 AM";
  html += `
    <div class="timeline-item">
      <div class="timeline-row">
        <div class="timeline-status">Order Confirmed</div>
        <div class="timeline-time">${baseTime}</div>
      </div>
      <div class="dotted-line"></div>
    </div>
  `;

  // 3. Intermediate Checkpoints (Dispatched / Multiple Reached)
  let isDeliveredLogged = false;

  history.forEach((h) => {
    if (h.status === "Assigned" || h.status === "Order Confirmed") return;

    if (h.status === "Delivered") {
      isDeliveredLogged = true;
      return;
    }

    // Insert date header only when day changes
    if (h.update_date && h.update_date !== lastSeenDate) {
      lastSeenDate = h.update_date;
      html += `
        <div class="timeline-date-divider">
          <span><i class="fa-regular fa-calendar"></i> ${h.display_date}</span>
        </div>
      `;
    }

    let displayLabel = h.status;
    if (h.current_location) {
      displayLabel += ` <span class="location">(${h.current_location})</span>`;
    }

    html += `
      <div class="timeline-item">
        <div class="timeline-row">
          <div class="timeline-status">${displayLabel}</div>
          <div class="timeline-time">${h.time_formatted}</div>
        </div>
        <div class="dotted-line"></div>
      </div>
    `;
  });

  // 4. Final Target Delivery Step
  const finalEstimatedDate = formatDateLabel(scheduledDate);
  const deliveredRecord = history.find((h) => h.status === "Delivered");

  let finalTitle = "Estimated Delivery";
  let finalTimeAndDate = `Est: ${finalEstimatedDate}`;

  if (isDeliveredLogged && deliveredRecord) {
    finalTitle = "Delivered";
    // Checks if delivery day moved to a new day, or displays delivered date + time
    const deliveredDateLabel =
      deliveredRecord.display_date || finalEstimatedDate;
    finalTimeAndDate = `${deliveredDateLabel}, ${deliveredRecord.time_formatted}`;

    // If delivered on a new calendar date, add the divider above it if missing
    if (
      deliveredRecord.update_date &&
      deliveredRecord.update_date !== lastSeenDate
    ) {
      html += `
        <div class="timeline-date-divider">
          <span><i class="fa-regular fa-calendar"></i> ${deliveredDateLabel}</span>
        </div>
      `;
    }
  }

  html += `
    <div class="timeline-item">
      <div class="timeline-row">
        <div class="timeline-status" style="color: ${isDeliveredLogged ? "#10b981" : "#111827"};">
          ${finalTitle}
        </div>
        <div class="timeline-time">${finalTimeAndDate}</div>
      </div>
    </div>
  `;

  container.innerHTML = html;
}

// Confirmation & Save Logic
async function saveUpdate() {
  const status = document.getElementById("statusSelect").value;
  const location = document.getElementById("currentLocation").value.trim();
  const eta = document.getElementById("etaInput").value.trim();

  if (status === "Reached" && !location) {
    if (window.Swal) {
      Swal.fire({
        icon: "warning",
        title: "Location Required",
        text: "Please enter the area/landmark reached.",
        confirmButtonColor: "#0b1536",
      });
    } else {
      alert("Please enter the area/landmark reached.");
    }
    return;
  }

  // Prettier Confirmation Popup
  const confirmationText = location
    ? `Want to update location to "${location}"?`
    : `Want to update status to "${status}"?`;

  if (window.Swal) {
    const confirmResult = await Swal.fire({
      title: "Confirm Update",
      text: confirmationText,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#0b1536",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, update it!",
    });

    if (!confirmResult.isConfirmed) return;
  } else {
    if (!confirm(confirmationText)) return;
  }

  // Submit to Backend
  try {
    const res = await fetch(`${API}/employee/${deliveryId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, location, eta }),
    });

    const result = await res.json();

    if (result.success) {
      if (window.Swal) {
        await Swal.fire({
          icon: "success",
          title: "Updated!",
          text: `Location logged: ${location || status}`,
          timer: 1500,
          showConfirmButton: false,
        });
      }

      document.getElementById("currentLocation").value = "";
      document.getElementById("etaInput").value = "";
      loadDetails();
    } else {
      if (window.Swal) {
        Swal.fire({
          icon: "error",
          title: "Update Failed",
          text: result.message || "Failed to update status.",
        });
      } else {
        alert(result.message || "Failed to update status.");
      }
    }
  } catch (err) {
    console.error("Update error:", err);
    if (window.Swal) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Could not connect to the server.",
      });
    } else {
      alert("Could not connect to the server.");
    }
  }
}

loadDetails();
