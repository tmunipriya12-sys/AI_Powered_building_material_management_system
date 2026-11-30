const API_BASE = "http://127.0.0.1:5000/api";

let currentReportId = null;

let salesChart = null;
let inventoryChart = null;


// =====================================================
// PAGE LOAD
// =====================================================

document.addEventListener("DOMContentLoaded", function () {

    loadReports();

    loadReportSummary();

    loadReportCharts();

    loadReportActivity();

    setupEventListeners();

});


// =====================================================
// EVENT LISTENERS
// =====================================================

function setupEventListeners() {

    const generateBtn =
        document.getElementById("generateReportBtn");

    const searchInput =
        document.getElementById("searchReport");

    const reportType =
        document.getElementById("reportType");

    const dateFilter =
        document.getElementById("dateFilter");


    if (generateBtn) {

        generateBtn.addEventListener(
            "click",
            generateReport
        );

    }


    if (searchInput) {

        searchInput.addEventListener(
            "input",
            filterReports
        );

    }


    if (reportType) {

        reportType.addEventListener(
            "change",
            filterReports
        );

    }


    if (dateFilter) {

        dateFilter.addEventListener(
            "change",
            filterReports
        );

    }


    document
        .getElementById("exportPdfBtn")
        ?.addEventListener(
            "click",
            exportPDF
        );


    document
        .getElementById("exportExcelBtn")
        ?.addEventListener(
            "click",
            exportExcel
        );


    document
        .getElementById("printReportBtn")
        ?.addEventListener(
            "click",
            printReport
        );


    document
        .getElementById("downloadCurrentBtn")
        ?.addEventListener(
            "click",
            function () {

                if (currentReportId) {

                    downloadReport(
                        currentReportId
                    );

                }

            }
        );


    document
        .getElementById("printCurrentBtn")
        ?.addEventListener(
            "click",
            function () {

                if (currentReportId) {

                    printCurrentReport();

                }

            }
        );

}


// =====================================================
// LOAD REPORTS
// =====================================================

async function loadReports() {

    try {

        const response =
            await fetch(
                `${API_BASE}/reports`
            );


        if (!response.ok) {

            throw new Error(
                "Unable to load reports"
            );

        }


        const reports =
            await response.json();


        displayReports(reports);


    } catch (error) {

        console.error(error);

        showTableMessage(
            "Unable to connect to the reports server."
        );

    }

}


// =====================================================
// DISPLAY REPORTS
// =====================================================

function displayReports(reports) {

    const tbody =
        document.getElementById(
            "reportTableBody"
        );


    tbody.innerHTML = "";


    if (!reports || reports.length === 0) {

        showTableMessage(
            "No reports found."
        );

        return;

    }


    reports.forEach(report => {

        const row =
            document.createElement("tr");


        const statusClass =
            report.status?.toLowerCase()
                .includes("generated")
                ? "completed-status"
                : "pending-status";


        row.innerHTML = `

            <td>${escapeHTML(report.report_id)}</td>

            <td>${escapeHTML(report.report_type)}</td>

            <td>${escapeHTML(report.generated_on)}</td>

            <td>${escapeHTML(report.prepared_by)}</td>

            <td class="${statusClass}">
                ${escapeHTML(report.status)}
            </td>

            <td>

                <button
                    class="view"
                    onclick="viewReport('${escapeHTML(report.report_id)}')">

                    View

                </button>


                <button
                    class="download"
                    onclick="downloadReport('${escapeHTML(report.report_id)}')">

                    Download

                </button>

            </td>

        `;


        tbody.appendChild(row);

    });

}


// =====================================================
// GENERATE REPORT
// =====================================================

async function generateReport() {

    const type =
        document.getElementById(
            "reportType"
        ).value;


    const period =
        document.getElementById(
            "dateFilter"
        ).value;


    if (type === "all") {

        alert(
            "Please select a specific report type."
        );

        return;

    }


    try {

        const response =
            await fetch(
                `${API_BASE}/reports/generate`,
                {

                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({

                        report_type: type,

                        period: period

                    })

                }
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.message ||
                "Report generation failed."
            );

        }


        alert(
            data.message ||
            "Report generated successfully."
        );


        loadReports();

        loadReportSummary();

        loadReportCharts();

        loadReportActivity();


    } catch (error) {

        console.error(error);

        alert(
            "Unable to generate report."
        );

    }

}


// =====================================================
// VIEW REPORT
// =====================================================

async function viewReport(reportId) {

    currentReportId = reportId;


    try {

        const response =
            await fetch(
                `${API_BASE}/reports/${reportId}`
            );


        const report =
            await response.json();


        if (!response.ok) {

            throw new Error(
                report.message ||
                "Report not found."
            );

        }


        document.getElementById(
            "reportID"
        ).textContent =
            report.report_id || "-";


        document.getElementById(
            "reportTypeView"
        ).textContent =
            report.report_type || "-";


        document.getElementById(
            "reportDate"
        ).textContent =
            report.generated_on || "-";


        document.getElementById(
            "reportAuthor"
        ).textContent =
            report.prepared_by || "-";


        document.getElementById(
            "reportStatus"
        ).textContent =
            report.status || "-";


        document.getElementById(
            "reportModal"
        ).style.display = "block";


    } catch (error) {

        console.error(error);

        alert(
            "Unable to load report details."
        );

    }

}


// =====================================================
// CLOSE MODAL
// =====================================================

function closeReportModal() {

    document.getElementById(
        "reportModal"
    ).style.display = "none";

}


// =====================================================
// DOWNLOAD REPORT
// =====================================================

function downloadReport(reportId) {

    window.open(
        `${API_BASE}/reports/${reportId}/download`,
        "_blank"
    );

}


// =====================================================
// CURRENT REPORT DOWNLOAD
// =====================================================

function downloadCurrentReport() {

    if (!currentReportId) {

        return;

    }


    downloadReport(
        currentReportId
    );

}


// =====================================================
// PRINT REPORT
// =====================================================

function printReport() {

    window.open(
        `${API_BASE}/reports/print`,
        "_blank"
    );

}


// =====================================================
// PRINT CURRENT REPORT
// =====================================================

function printCurrentReport() {

    if (!currentReportId) {

        return;

    }


    window.open(
        `${API_BASE}/reports/${currentReportId}/print`,
        "_blank"
    );

}


// =====================================================
// EXPORT PDF
// =====================================================

function exportPDF() {

    const type =
        document.getElementById(
            "reportType"
        ).value;


    const period =
        document.getElementById(
            "dateFilter"
        ).value;


    window.open(
        `${API_BASE}/reports/export/pdf?type=${encodeURIComponent(type)}&period=${encodeURIComponent(period)}`,
        "_blank"
    );

}


// =====================================================
// EXPORT EXCEL
// =====================================================

function exportExcel() {

    const type =
        document.getElementById(
            "reportType"
        ).value;


    const period =
        document.getElementById(
            "dateFilter"
        ).value;


    window.open(
        `${API_BASE}/reports/export/excel?type=${encodeURIComponent(type)}&period=${encodeURIComponent(period)}`,
        "_blank"
    );

}


// =====================================================
// SEARCH + FILTER
// =====================================================

function filterReports() {

    const search =
        document.getElementById(
            "searchReport"
        ).value.toLowerCase();


    const selectedType =
        document.getElementById(
            "reportType"
        ).value;


    const rows =
        document.querySelectorAll(
            "#reportTableBody tr"
        );


    rows.forEach(row => {

        const text =
            row.textContent.toLowerCase();


        const typeText =
            row.cells[1]
                ?.textContent
                .toLowerCase();


        const matchesSearch =
            text.includes(search);


        let matchesType = true;


        if (selectedType !== "all") {

            matchesType =
                typeText.includes(
                    selectedType
                );

        }


        row.style.display =
            matchesSearch && matchesType
                ? ""
                : "none";

    });

}


// =====================================================
// LOAD SUMMARY
// =====================================================

async function loadReportSummary() {

    try {

        const response =
            await fetch(
                `${API_BASE}/reports/summary`
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                "Summary unavailable"
            );

        }


        document.getElementById(
            "totalRevenue"
        ).textContent =
            data.total_revenue || "₹0";


        document.getElementById(
            "totalOrders"
        ).textContent =
            data.total_orders || "0";


        document.getElementById(
            "completedDeliveries"
        ).textContent =
            data.completed_deliveries || "0";


        document.getElementById(
            "businessPerformance"
        ).textContent =
            `${data.business_performance || 0}%`;


        document.getElementById(
            "topProduct"
        ).textContent =
            data.top_product || "-";


        document.getElementById(
            "topProductSales"
        ).textContent =
            data.top_product_sales || "-";


        document.getElementById(
            "highestRevenueProduct"
        ).textContent =
            data.highest_revenue_product || "-";


        document.getElementById(
            "highestRevenueAmount"
        ).textContent =
            data.highest_revenue_amount || "-";


        document.getElementById(
            "lowStockProduct"
        ).textContent =
            data.low_stock_product || "-";


        document.getElementById(
            "lowStockStatus"
        ).textContent =
            data.low_stock_status || "-";


        document.getElementById(
            "bestCustomer"
        ).textContent =
            data.best_customer || "-";


        document.getElementById(
            "bestCustomerAmount"
        ).textContent =
            data.best_customer_amount || "-";


    } catch (error) {

        console.error(
            "Summary error:",
            error
        );

    }

}


// =====================================================
// LOAD CHARTS
// =====================================================

async function loadReportCharts() {

    try {

        const response =
            await fetch(
                `${API_BASE}/reports/charts`
            );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                "Chart data unavailable"
            );

        }


        createSalesChart(
            data.sales
        );


        createInventoryChart(
            data.inventory
        );


    } catch (error) {

        console.error(
            "Chart error:",
            error
        );

    }

}


// =====================================================
// SALES CHART
// =====================================================

function createSalesChart(data) {

    const canvas =
        document.getElementById(
            "salesChart"
        );


    if (!canvas) return;


    if (salesChart) {

        salesChart.destroy();

    }


    salesChart =
        new Chart(
            canvas,
            {

                type: "bar",

                data: {

                    labels:
                        data?.labels || [],

                    datasets: [

                        {

                            label:
                                "Monthly Sales",

                            data:
                                data?.values || []

                        }

                    ]

                },

                options: {

                    responsive: true,

                    maintainAspectRatio: false

                }

            }

        );

}


// =====================================================
// INVENTORY CHART
// =====================================================

function createInventoryChart(data) {

    const canvas =
        document.getElementById(
            "inventoryChart"
        );


    if (!canvas) return;


    if (inventoryChart) {

        inventoryChart.destroy();

    }


    inventoryChart =
        new Chart(
            canvas,
            {

                type: "pie",

                data: {

                    labels:
                        data?.labels || [],

                    datasets: [

                        {

                            data:
                                data?.values || []

                        }

                    ]

                },

                options: {

                    responsive: true,

                    maintainAspectRatio: false

                }

            }

        );

}


// =====================================================
// RECENT ACTIVITY
// =====================================================

async function loadReportActivity() {

    try {

        const response =
            await fetch(
                `${API_BASE}/reports/activity`
            );


        const activities =
            await response.json();


        const container =
            document.getElementById(
                "reportActivityList"
            );


        container.innerHTML = "";


        activities.forEach(activity => {

            const div =
                document.createElement("div");


            div.className =
                "activity";


            div.innerHTML = `

                <span class="dot ${escapeHTML(
                    activity.type || "green"
                )}"></span>

                ${escapeHTML(
                    activity.message
                )}

                <small>
                    ${escapeHTML(
                        activity.time
                    )}
                </small>

            `;


            container.appendChild(div);

        });


    } catch (error) {

        console.error(
            "Activity error:",
            error
        );

    }

}


// =====================================================
// TABLE MESSAGE
// =====================================================

function showTableMessage(message) {

    const tbody =
        document.getElementById(
            "reportTableBody"
        );


    tbody.innerHTML = `

        <tr>

            <td colspan="6"
                style="text-align:center;padding:30px;">

                ${message}

            </td>

        </tr>

    `;

}


// =====================================================
// SECURITY
// =====================================================

function escapeHTML(value) {

    if (value === null ||
        value === undefined) {

        return "";

    }


    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");

}


// =====================================================
// CLOSE MODAL WHEN CLICKING OUTSIDE
// =====================================================

window.addEventListener(
    "click",
    function (event) {

        const modal =
            document.getElementById(
                "reportModal"
            );


        if (event.target === modal) {

            closeReportModal();

        }

    }
);