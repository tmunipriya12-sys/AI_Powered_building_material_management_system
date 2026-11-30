const registerForm = document.getElementById("registerForm");

registerForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const customer_name = document.getElementById("customer_name").value.trim();
  const email = document.getElementById("email").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const age = document.getElementById("age").value.trim();
  const gender = document.getElementById("gender").value;
  const location = document.getElementById("location").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  // 1. Mandatory check for all fields
  if (!customer_name || !email || !phone || !age || !gender || !location || !password || !confirmPassword) {
    Swal.fire({
      icon: "warning",
      title: "Missing Details",
      text: "All fields are required. Please fill in your name, email, phone, age, gender, location, and password.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  // 2. Strict Email regex verification (requires @ and a valid domain like .com, .in, .org)
  const emailPattern = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]{2,}$/;
  if (!emailPattern.test(email)) {
    Swal.fire({
      icon: "error",
      title: "Invalid Email",
      text: "Please enter a valid complete email address containing '@' and a domain (e.g. name@domain.com or name@domain.in).",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  // 3. Exactly 10-digit Phone Check
  const phonePattern = /^[0-9]{10}$/;
  if (!phonePattern.test(phone)) {
    Swal.fire({
      icon: "warning",
      title: "Invalid Phone",
      text: "Please enter a valid 10-digit phone number.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  // 4. Age Check (18 to 100)
  const ageNum = parseInt(age, 10);
  if (isNaN(ageNum) || ageNum < 18 || ageNum > 100) {
    Swal.fire({
      icon: "error",
      title: "Invalid Age",
      text: "Age must be between 18 and 100 years.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  // 5. Password length check
  if (password.length < 6) {
    Swal.fire({
      icon: "error",
      title: "Password Too Short",
      text: "Password must be at least 6 characters long.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  // 6. Password Match Check
  if (password !== confirmPassword) {
    Swal.fire({
      icon: "error",
      title: "Password Mismatch",
      text: "Passwords do not match.",
      confirmButtonColor: "#0b1536",
    });
    return;
  }

  const registerData = {
    customer_name: customer_name,
    email: email,
    phone: phone,
    age: ageNum,
    gender: gender,
    location: location,
    password: password,
  };

  // Show loading indicator
  Swal.fire({
    title: "Creating Account...",
    allowOutsideClick: false,
    didOpen: () => Swal.showLoading(),
  });

  try {
    const response = await fetch("http://127.0.0.1:5001/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(registerData),
    });

    const result = await response.json();

    if (response.ok && result.success) {
      await Swal.fire({
        icon: "success",
        title: "Registration Successful!",
        text: result.message || "Your account has been created. Please log in to continue.",
        confirmButtonColor: "#0b1536",
        confirmButtonText: "Go to Login",
      });
      window.location.href = "login.html";
    } else {
      Swal.fire({
        icon: "error",
        title: "Registration Failed",
        text: result.message || "Something went wrong. Please try again.",
        confirmButtonColor: "#0b1536",
      });
    }
  } catch (error) {
    console.error("Register Error:", error);
    Swal.fire({
      icon: "error",
      title: "Server Error",
      text: "Cannot connect to server. Please check your backend connection.",
      confirmButtonColor: "#0b1536",
    });
  }
});