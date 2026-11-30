function logout(){

    // Clear login session
    sessionStorage.removeItem("employee_id");
    sessionStorage.removeItem("employee_name");
    sessionStorage.removeItem("role");

    // Redirect to login page
    window.location.href="../auth/login.html";
}