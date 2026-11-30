import re
import bcrypt
from flask import Blueprint, request, jsonify
from db import get_db_connection

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

# --------------------------------------------------
# 1. VERIFY USER (EMAIL + PHONE MATCH FOR CUSTOMER OR ADMIN)
# --------------------------------------------------
@auth_bp.route("/verify-reset", methods=["POST"])
def verify_reset():
    data = request.json or {}
    email = (data.get("email") or "").strip()
    phone = (data.get("phone") or "").strip()
    role = (data.get("role") or "customer").strip().lower()

    if not email or not phone:
        return jsonify({
            "success": False,
            "message": "Both email and phone number are required."
        }), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True, buffered=True)

    try:
        if role == "admin":
            # Search in admins table
            cursor.execute("""
                SELECT admin_id, name, email, phone 
                FROM admins 
                WHERE LOWER(email) = LOWER(%s) AND phone = %s
            """, (email, phone))
            admin = cursor.fetchone()

            if not admin:
                return jsonify({
                    "success": False,
                    "message": "Verification failed due to mismatched admin email and phone number. Please enter correct details."
                }), 400

            return jsonify({
                "success": True,
                "message": "Admin verification successful.",
                "user_id": admin["admin_id"],
                "customer_id": admin["admin_id"],
                "role": "admin"
            }), 200

        elif role == "employee":
            # Search in employees table
            cursor.execute("""
                SELECT employee_id, name, email, phone 
                FROM employees 
                WHERE LOWER(email) = LOWER(%s) AND phone = %s
            """, (email, phone))
            employee = cursor.fetchone()

            if not employee:
                return jsonify({
                    "success": False,
                    "message": "Verification failed due to mismatched employee email and phone number."
                }), 400

            return jsonify({
                "success": True,
                "message": "Employee verification successful.",
                "user_id": employee["employee_id"],
                "customer_id": employee["employee_id"],
                "role": "employee"
            }), 200

        else:
            # Default: Customer check
            cursor.execute("""
                SELECT customer_id, customer_name, email, phone 
                FROM customers 
                WHERE LOWER(email) = LOWER(%s) AND phone = %s
            """, (email, phone))
            customer = cursor.fetchone()

            if not customer:
                return jsonify({
                    "success": False,
                    "message": "verification failed due to mismatched email and phone number please enter correct details"
                }), 400

            return jsonify({
                "success": True,
                "message": "Verification successful.",
                "user_id": customer["customer_id"],
                "customer_id": customer["customer_id"],
                "role": "customer"
            }), 200

    except Exception as e:
        print("Verification error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        cursor.close()
        conn.close()


# --------------------------------------------------
# 2. UPDATE PASSWORD (HASHED WITH BCRYPT)
# --------------------------------------------------
@auth_bp.route("/reset-password", methods=["POST"])
def reset_password():
    data = request.json or {}
    user_id = data.get("user_id") or data.get("customer_id")
    role = (data.get("role") or "customer").strip().lower()
    new_password = data.get("new_password") or ""

    if not user_id or not new_password:
        return jsonify({
            "success": False,
            "message": "Missing user identifier or new password."
        }), 400

    if len(new_password) < 6:
        return jsonify({
            "success": False,
            "message": "Password must be at least 6 characters long."
        }), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        # Secure salted bcrypt hash
        salt = bcrypt.gensalt(rounds=10)
        hashed_password = bcrypt.hashpw(new_password.encode("utf-8"), salt).decode("utf-8")

        if role == "admin":
            cursor.execute("""
                UPDATE admins 
                SET password = %s 
                WHERE admin_id = %s
            """, (hashed_password, user_id))
        elif role == "employee":
            cursor.execute("""
                UPDATE employees 
                SET password = %s 
                WHERE employee_id = %s
            """, (hashed_password, user_id))
        else:
            # Customer reset
            cursor.execute("""
                UPDATE customers 
                SET password = %s 
                WHERE customer_id = %s
            """, (hashed_password, user_id))

        conn.commit()
        return jsonify({
            "success": True,
            "message": "Password updated successfully. You can now login."
        }), 200

    except Exception as e:
        if conn:
            conn.rollback()
        print("Reset password error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        cursor.close()
        conn.close()


# -----------------------------
# 3. LOGIN (BCRYPT + PLAIN-TEXT FALLBACK)
# -----------------------------
@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.json or {}

    email = (data.get("email") or "").strip()
    password = data.get("password", "")
    role = (data.get("role") or "customer").strip().lower()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True, buffered=True)

    try:
        if role == "admin":
            cursor.execute("SELECT * FROM admins WHERE LOWER(email) = LOWER(%s)", (email,))
        elif role == "employee":
            cursor.execute("SELECT * FROM employees WHERE LOWER(email) = LOWER(%s)", (email,))
        else:
            cursor.execute("SELECT * FROM customers WHERE LOWER(email) = LOWER(%s)", (email,))

        user = cursor.fetchone()

        if not user:
            return jsonify({
                "success": False,
                "message": "Invalid Email"
            }), 401

        stored_password = user.get("password") or ""
        is_valid = False

        # Check bcrypt hash ($2b$ or $2a$)
        if stored_password.startswith("$2b$") or stored_password.startswith("$2a$"):
            try:
                is_valid = bcrypt.checkpw(password.encode("utf-8"), stored_password.encode("utf-8"))
            except Exception:
                is_valid = False
        else:
            # Fallback for existing plain-text entries (e.g. 'admin123')
            is_valid = (stored_password == password)

        if not is_valid:
            return jsonify({
                "success": False,
                "message": "Invalid Password"
            }), 401

        # Remove password before sending response
        user.pop("password", None)

        return jsonify({
            "success": True,
            "message": "Login Successful",
            "user": user
        }), 200

    except Exception as e:
        print("Login Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        cursor.close()
        conn.close()


# -----------------------------
# 4. REGISTER CUSTOMER
# -----------------------------
@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.json or {}

    customer_name = (data.get("customer_name") or "").strip()
    email = (data.get("email") or "").strip()
    phone = (data.get("phone") or "").strip()
    location = (data.get("location") or "").strip()
    age = data.get("age")
    gender = (data.get("gender") or "").strip()
    password = data.get("password") or ""

    # 1. Mandatory check
    if not all([customer_name, email, phone, location, age, gender, password]):
        return jsonify({
            "success": False,
            "message": "All fields are strictly required."
        }), 400

    # 2. Strict Email regex check
    email_regex = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"
    if not re.match(email_regex, email) or "." not in email.split("@")[-1]:
        return jsonify({
            "success": False,
            "message": "Invalid email format. Please enter a complete valid email (e.g. name@domain.com)."
        }), 400

    # 3. 10-digit phone check
    if not re.match(r"^[0-9]{10}$", phone):
        return jsonify({
            "success": False,
            "message": "Please enter a valid 10-digit phone number."
        }), 400

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True, buffered=True)

    try:
        # 4. Check for duplicate email
        cursor.execute("SELECT customer_id FROM customers WHERE LOWER(email) = LOWER(%s) LIMIT 1", (email,))
        if cursor.fetchone():
            return jsonify({
                "success": False,
                "message": "This email address is already registered. Please login or use another email."
            }), 409

        # 5. Check for duplicate phone in customers
        cursor.execute("SELECT customer_id FROM customers WHERE phone = %s LIMIT 1", (phone,))
        if cursor.fetchone():
            return jsonify({
                "success": False,
                "message": "This phone number is already registered with another customer account."
            }), 409

        # 6. Check for duplicate phone in customer_data (if table exists)
        try:
            cursor.execute("SELECT customer_id FROM customer_data WHERE phone_number = %s LIMIT 1", (phone,))
            if cursor.fetchone():
                return jsonify({
                    "success": False,
                    "message": "This phone number is already registered in our system records."
                }), 409
        except Exception:
            pass

        # 7. Hash password with bcrypt
        salt = bcrypt.gensalt(rounds=10)
        hashed_password = bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

        # 8. Find lowest unused customer_id
        cursor.execute("""
            SELECT COALESCE(
                (SELECT 1 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM customers WHERE customer_id = 1)),
                (SELECT MIN(t1.customer_id + 1)
                 FROM customers t1
                 LEFT JOIN customers t2 ON t1.customer_id + 1 = t2.customer_id
                 WHERE t2.customer_id IS NULL)
            ) AS next_id
        """)
        row = cursor.fetchone()
        next_id = row["next_id"] if row and row["next_id"] else 1

        # 9. Insert customer
        cursor.execute("""
            INSERT INTO customers (customer_id, customer_name, email, phone, age, gender, location, password, status, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Active', NOW())
        """, (next_id, customer_name, email, phone, int(age), gender, location, hashed_password))

        conn.commit()

        return jsonify({
            "success": True,
            "message": "Registration successful! You can now login."
        }), 201

    except Exception as e:
        if conn:
            conn.rollback()
        print("Registration Error:", str(e))
        return jsonify({
            "success": False,
            "message": "Database Error: " + str(e)
        }), 500

    finally:
        cursor.close()
        conn.close()