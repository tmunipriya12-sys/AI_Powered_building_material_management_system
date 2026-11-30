document.addEventListener("DOMContentLoaded", function () {

    const logoutBtn = document.getElementById("logoutBtn");

    if (!logoutBtn) {
        return;
    }

    logoutBtn.addEventListener("click", async function (event) {

        event.preventDefault();

        const confirmed = confirm(
            "Are you sure you want to logout?"
        );

        if (!confirmed) {
            return;
        }

        try {

            // To match your backend route (e.g., "/api/logout" if prefixed, or keep "/logout" if registered at root):
            const response = await fetch("/api/logout", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                }
            });

            const data = await response.json();

            if (response.ok && data.success) {

                // Remove any frontend login information
                sessionStorage.clear();

                // Redirect to login page
                window.location.href = "login.html";

            } else {

                alert(
                    data.message ||
                    "Logout failed. Please try again."
                );

            }

        } catch (error) {

            console.error("Logout error:", error);

            alert(
                "Unable to connect to the server. Please try again."
            );

        }

    });

});