from datetime import datetime
from flask import Blueprint, jsonify, request
from db import get_db_connection

customer_bp = Blueprint("customer", __name__, url_prefix="/api/customers")


# =========================================================
# GET ALL CUSTOMERS
# =========================================================
@customer_bp.route("", methods=["GET"])
@customer_bp.route("/", methods=["GET"])
def get_customers():
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # 1. Historical dataset customers
        cursor.execute("""
            SELECT
                customer_id,
                customer_name,
                phone_number,
                age,
                gender,
                city
            FROM customer_data
            ORDER BY customer_id
        """)
        historical_customers = cursor.fetchall() or []

        # 2. Registered customers
        cursor.execute("""
            SELECT
                customer_id,
                customer_name,
                phone,
                email,
                age,
                gender,
                location,
                status,
                created_at
            FROM customers
            ORDER BY customer_id
        """)
        registered_customers = cursor.fetchall() or []

        customers = []

        for customer in historical_customers:
            customers.append({
                "customer_id": str(customer["customer_id"]),
                "customer_name": customer["customer_name"] or "",
                "phone_number": customer["phone_number"] or "",
                "age": customer["age"] if customer["age"] is not None else "",
                "gender": customer["gender"] or "",
                "city": customer["city"] or "",
                "source": "historical",
                "registered_customer_id": None
            })

        for customer in registered_customers:
            customers.append({
                "customer_id": "R" + str(customer["customer_id"]),
                "customer_name": customer["customer_name"] or "",
                "phone_number": customer["phone"] or "",
                "age": customer["age"] if customer["age"] is not None else "",
                "gender": customer["gender"] or "",
                "city": customer["location"] or "",
                "email": customer["email"] or "",
                "status": customer["status"] or "Active",
                "source": "registered",
                "registered_customer_id": customer["customer_id"]
            })

        return jsonify({
            "success": True,
            "count": len(customers),
            "data": customers
        })

    except Exception as e:
        print("Get customers error:", e)
        return jsonify({
            "success": False,
            "message": "Unable to fetch customers",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


# =========================================================
# GET CUSTOMER BY EMAIL (FOR ACTIVE LOGIN SESSIONS)
# =========================================================
@customer_bp.route("/by-email", methods=["GET"])
def get_customer_by_email():
    email = request.args.get("email")
    if not email:
        return jsonify({"success": False, "message": "Email is required"}), 400

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                customer_id,
                customer_name,
                phone,
                email,
                age,
                gender,
                location,
                status
            FROM customers
            WHERE LOWER(email) = LOWER(%s)
            LIMIT 1
        """, (email.strip(),))

        customer = cursor.fetchone()

        if not customer:
            return jsonify({"success": False, "message": "Customer not found"}), 404

        return jsonify({
            "success": True,
            "data": {
                "customer_id": customer["customer_id"],
                "customer_name": customer["customer_name"] or "",
                "phone_number": customer["phone"] or "",
                "email": customer["email"] or "",
                "city": customer["location"] or "",
                "source": "registered"
            }
        })

    except Exception as e:
        print("Get customer by email error:", e)
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


# =========================================================
# GET CUSTOMER BY ID (SUPPORTS BOTH '1' AND 'R1')
# =========================================================
@customer_bp.route("/<customer_id>", methods=["GET"])
def get_customer(customer_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # 1. First search registered `customers` table
        actual_id = customer_id[1:] if str(customer_id).startswith("R") else customer_id

        cursor.execute("""
            SELECT
                customer_id,
                customer_name,
                phone,
                email,
                age,
                gender,
                location,
                status,
                created_at
            FROM customers
            WHERE customer_id = %s
            LIMIT 1
        """, (actual_id,))

        reg_customer = cursor.fetchone()

        if reg_customer:
            return jsonify({
                "success": True,
                "data": {
                    "customer_id": reg_customer["customer_id"],
                    "customer_name": reg_customer["customer_name"] or "",
                    "phone_number": reg_customer["phone"] or "",
                    "email": reg_customer["email"] or "",
                    "age": reg_customer["age"] if reg_customer["age"] is not None else "",
                    "gender": reg_customer["gender"] or "",
                    "city": reg_customer["location"] or "",
                    "status": reg_customer["status"] or "Active",
                    "source": "registered"
                }
            })

        # 2. Fallback to `customer_data` table (historical)
        cursor.execute("""
            SELECT
                customer_id,
                customer_name,
                phone_number,
                age,
                gender,
                city
            FROM customer_data
            WHERE customer_id = %s
            LIMIT 1
        """, (customer_id,))

        hist_customer = cursor.fetchone()

        if hist_customer:
            return jsonify({
                "success": True,
                "data": {
                    "customer_id": str(hist_customer["customer_id"]),
                    "customer_name": hist_customer["customer_name"] or "",
                    "phone_number": hist_customer["phone_number"] or "",
                    "age": hist_customer["age"] or "",
                    "gender": hist_customer["gender"] or "",
                    "city": hist_customer["city"] or "",
                    "source": "historical"
                }
            })

        return jsonify({
            "success": False,
            "message": "Customer not found"
        }), 404

    except Exception as e:
        print("Get customer error:", e)
        return jsonify({
            "success": False,
            "message": "Unable to fetch customer",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


# =========================================================
# UPDATE CUSTOMER
# =========================================================
@customer_bp.route("/<customer_id>", methods=["PUT"])
def update_customer(customer_id):
    connection = None
    cursor = None

    try:
        data = request.get_json() or {}
        customer_name = data.get("customer_name")
        phone_number = data.get("phone_number")

        if not customer_name or not phone_number:
            return jsonify({
                "success": False,
                "message": "Name and phone number are required"
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor()

        actual_id = customer_id[1:] if str(customer_id).startswith("R") else customer_id

        # Check if registered customer
        cursor.execute("SELECT customer_id FROM customers WHERE customer_id = %s", (actual_id,))
        if cursor.fetchone():
            cursor.execute("""
                UPDATE customers
                SET customer_name = %s, phone = %s
                WHERE customer_id = %s
            """, (customer_name, phone_number, actual_id))
        else:
            # Historical customer update
            cursor.execute("""
                UPDATE customer_data
                SET customer_name = %s, age = %s, gender = %s, city = %s, phone_number = %s
                WHERE customer_id = %s
            """, (
                customer_name,
                data.get("age"),
                data.get("gender"),
                data.get("city"),
                phone_number,
                customer_id
            ))

        connection.commit()
        return jsonify({
            "success": True,
            "message": "Customer updated successfully"
        })

    except Exception as e:
        if connection:
            connection.rollback()
        return jsonify({
            "success": False,
            "message": "Unable to update customer",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


# =========================================================
# NEW CUSTOMERS THIS MONTH
# =========================================================
@customer_bp.route("/new-this-month", methods=["GET"])
def new_customers_this_month():
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            SELECT COUNT(*)
            FROM customers
            WHERE YEAR(created_at) = YEAR(CURDATE())
              AND MONTH(created_at) = MONTH(CURDATE())
        """)

        result = cursor.fetchone()
        count = result[0] if result else 0

        return jsonify({
            "success": True,
            "count": count
        })

    except Exception as e:
        return jsonify({
            "success": False,
            "message": "Unable to calculate new customers",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()
# =========================================================
# CUSTOMER PROFILE STATS SUMMARY
# =========================================================
@customer_bp.route("/<customer_id>/stats", methods=["GET"])
def get_customer_profile_stats(customer_id):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        actual_id = customer_id[1:] if str(customer_id).startswith("R") else customer_id

        # 1. Member since date
        cursor.execute("SELECT DATE_FORMAT(created_at, '%M %Y') AS member_since FROM customers WHERE customer_id = %s", (actual_id,))
        cust = cursor.fetchone()
        member_since = cust["member_since"] if cust and cust["member_since"] else "January 2026"

        # 2. Total completed deliveries
        cursor.execute("""
            SELECT COUNT(*) AS total_delivered 
            FROM orders 
            WHERE customer_id = %s AND LOWER(status) = 'delivered'
        """, (actual_id,))
        deliv = cursor.fetchone()
        total_delivered = deliv["total_delivered"] if deliv else 0

        # 3. Total reviews submitted
        cursor.execute("SELECT COUNT(*) AS total_reviews FROM reviews WHERE customer_id = %s", (actual_id,))
        rev = cursor.fetchone()
        total_reviews = rev["total_reviews"] if rev else 0

        # 4. Total products in catalog
        cursor.execute("SELECT COUNT(*) AS total_products FROM product")
        prod = cursor.fetchone()
        total_products = prod["total_products"] if prod else 0

        return jsonify({
            "success": True,
            "data": {
                "member_since": member_since,
                "total_deliveries": f"{total_delivered} Completed",
                "reviews_submitted": f"{total_reviews} Reviews",
                "products_viewed": f"{total_products} Products"
            }
        }), 200

    except Exception as e:
        print("Profile stats error:", e)
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        if cursor: cursor.close()
        if conn: conn.close()


# =========================================================
# CUSTOMER CHANGE PASSWORD (WITH OLD PASSWORD CHECK)
# =========================================================
@customer_bp.route("/<customer_id>/password", methods=["PUT"])
def change_customer_password(customer_id):
    data = request.get_json() or {}
    old_password = data.get("old_password", "").strip()
    new_password = data.get("new_password", "").strip()

    if not old_password or not new_password:
        return jsonify({
            "success": False,
            "message": "Both current password and new password are required."
        }), 400

    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        actual_id = customer_id[1:] if str(customer_id).startswith("R") else customer_id

        # 1. Fetch current stored password
        cursor.execute("SELECT password FROM customers WHERE customer_id = %s", (actual_id,))
        customer = cursor.fetchone()

        if not customer:
            return jsonify({"success": False, "message": "Customer account not found."}), 404

        stored_password = customer.get("password") or ""

        # 2. Verify Old Password matches
        if stored_password != old_password:
            return jsonify({
                "success": False,
                "message": "Current password does not match our records."
            }), 401

        # 3. Update to New Password
        cursor.execute("UPDATE customers SET password = %s WHERE customer_id = %s", (new_password, actual_id))
        conn.commit()

        return jsonify({
            "success": True,
            "message": "Your password has been changed successfully."
        }), 200

    except Exception as e:
        if conn:
            conn.rollback()
        print("Password Change Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

# =========================================================
# PERMANENTLY DELETE CUSTOMER
# =========================================================
@customer_bp.route("/<customer_id>", methods=["DELETE"])
def delete_customer(customer_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        actual_id = customer_id[1:] if str(customer_id).startswith("R") else customer_id

        # 1. If ID starts with 'R' or matches in registered customers table
        if str(customer_id).startswith("R"):
            cursor.execute("DELETE FROM customers WHERE customer_id = %s", (actual_id,))
        else:
            # Check customers table first
            cursor.execute("DELETE FROM customers WHERE customer_id = %s", (actual_id,))
            # If not in customers, delete from historical dataset table
            if cursor.rowcount == 0:
                cursor.execute("DELETE FROM customer_data WHERE customer_id = %s", (actual_id,))

        if cursor.rowcount == 0:
            return jsonify({
                "success": False,
                "message": f"Customer {customer_id} not found."
            }), 404

        connection.commit()

        return jsonify({
            "success": True,
            "message": f"Customer {customer_id} permanently removed from database."
        }), 200

    except Exception as e:
        if connection:
            connection.rollback()
        print("Delete customer error:", e)
        return jsonify({
            "success": False,
            "message": "Unable to delete customer. Ensure no active orders depend on this customer.",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()