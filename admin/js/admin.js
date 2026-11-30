// =========================================================
// CURRENT DATE AND TIME
// =========================================================

function updateClock() {

    const date = document.getElementById("date");
    const time = document.getElementById("time");

    if (date && time) {

        const now = new Date();

        date.innerHTML = now.toLocaleDateString();

        time.innerHTML = now.toLocaleTimeString();

    }
}


// Update immediately
updateClock();

// Update every second
setInterval(updateClock, 1000);


// =========================================================
// LOAD DASHBOARD DATA
// =========================================================

async function loadDashboardData() {

    try {

        const response = await fetch(
            "http://127.0.0.1:5001/api/dashboard/summary"
        );

        if (!response.ok) {

            throw new Error(
                "Server returned status " + response.status
            );

        }

        const result = await response.json();


        if (!result.success) {

            throw new Error(
                result.message || "Unable to load dashboard data"
            );

        }


        const data = result.data;


        // -------------------------------------------------
        // TOTAL CUSTOMERS
        // -------------------------------------------------

        const totalCustomers =
            document.getElementById("totalCustomers");

        if (totalCustomers) {

            totalCustomers.textContent =
                data.totalCustomers.toLocaleString();

        }


        // -------------------------------------------------
        // TOTAL EMPLOYEES
        // -------------------------------------------------

        const totalEmployees =
            document.getElementById("totalEmployees");

        if (totalEmployees) {

            totalEmployees.textContent =
                data.totalEmployees.toLocaleString();

        }


        // -------------------------------------------------
        // TOTAL PRODUCTS
        // -------------------------------------------------

        const totalProducts =
            document.getElementById("totalProducts");

        if (totalProducts) {

            totalProducts.textContent =
                data.totalProducts.toLocaleString();

        }


        // -------------------------------------------------
        // TOTAL ORDERS
        // -------------------------------------------------

        const totalOrders =
            document.getElementById("totalOrders");

        if (totalOrders) {

            if (data.totalOrders === null) {

                totalOrders.textContent = "N/A";

            } else {

                totalOrders.textContent =
                    data.totalOrders.toLocaleString();

            }

        }


        // -------------------------------------------------
        // PENDING DELIVERIES
        // -------------------------------------------------

        const pendingDeliveries =
            document.getElementById("pendingDeliveries");

        if (pendingDeliveries) {

            if (data.pendingDeliveries === null) {

                pendingDeliveries.textContent = "N/A";

            } else {

                pendingDeliveries.textContent =
                    data.pendingDeliveries.toLocaleString();

            }

        }


        // -------------------------------------------------
        // MONTHLY REVENUE
        // -------------------------------------------------

        const monthlyRevenue =
            document.getElementById("monthlyRevenue");

        if (monthlyRevenue) {

            monthlyRevenue.textContent =
                formatIndianCurrency(data.monthlyRevenue);

        }


        // -------------------------------------------------
        // LOW STOCK ALERTS
        // -------------------------------------------------

        const lowStockAlerts =
            document.getElementById("lowStockAlerts");

        if (lowStockAlerts) {

            lowStockAlerts.textContent =
                data.lowStockAlerts.toLocaleString();

        }


        // -------------------------------------------------
        // INVENTORY STATUS
        // -------------------------------------------------

        const inventoryStatus =
            document.getElementById("inventoryStatus");

        if (inventoryStatus) {

            inventoryStatus.textContent =
                data.inventoryStatus + "%";

        }


    } catch (error) {

        console.error(
            "Dashboard loading error:",
            error
        );

        showDashboardError();

    }

}


// =========================================================
// FORMAT INDIAN CURRENCY
// =========================================================

function formatIndianCurrency(amount) {

    amount = Number(amount) || 0;

    if (amount >= 10000000) {

        return "₹" +
            (amount / 10000000).toFixed(2) +
            " Cr";

    }

    if (amount >= 100000) {

        return "₹" +
            (amount / 100000).toFixed(2) +
            " L";

    }

    if (amount >= 1000) {

        return "₹" +
            (amount / 1000).toFixed(1) +
            " K";

    }

    return "₹" + amount.toLocaleString("en-IN");

}


// =========================================================
// DASHBOARD ERROR
// =========================================================

function showDashboardError() {

    const elements = [

        "totalCustomers",
        "totalEmployees",
        "totalProducts",
        "lowStockAlerts",
        "inventoryStatus"

    ];


    elements.forEach(function(id) {

        const element =
            document.getElementById(id);

        if (element) {

            element.textContent = "—";

        }

    });

}


// =========================================================
// LOAD DASHBOARD WHEN PAGE OPENS
// =========================================================

loadDashboardData();