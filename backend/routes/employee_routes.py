from flask import Blueprint, jsonify, request
from db import get_db_connection


employee_bp = Blueprint(
    "employee",
    __name__,
    url_prefix="/api/employees"
)


# =========================================================
# GET ALL EMPLOYEES
# =========================================================

@employee_bp.route("/", methods=["GET"])
def get_employees():

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                employee_id,
                employee_name,
                department,
                email,
                phone,
                status,
                created_at
            FROM employees
            ORDER BY employee_id
        """)

        employees = cursor.fetchall()

        return jsonify({
            "success": True,
            "count": len(employees),
            "data": employees
        })

    except Exception as e:

        print("Get employees error:", e)

        return jsonify({
            "success": False,
            "message": "Unable to fetch employees",
            "error": str(e)
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# =========================================================
# GET EMPLOYEE BY ID
# =========================================================

@employee_bp.route("/<employee_id>", methods=["GET"])
def get_employee(employee_id):

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                employee_id,
                employee_name,
                department,
                email,
                phone,
                status
            FROM employees
            WHERE employee_id = %s
        """, (employee_id,))

        employee = cursor.fetchone()

        if not employee:

            return jsonify({
                "success": False,
                "message": "Employee not found"
            }), 404

        return jsonify({
            "success": True,
            "data": employee
        })

    except Exception as e:

        print("Get employee error:", e)

        return jsonify({
            "success": False,
            "message": "Unable to fetch employee",
            "error": str(e)
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# =========================================================
# UPDATE EMPLOYEE
# =========================================================
@employee_bp.route("/<employee_id>", methods=["PUT"])
def update_employee(employee_id):
    connection = None
    cursor = None

    try:
        data = request.get_json()

        if not data:
            return jsonify({
                "success": False,
                "message": "No data received"
            }), 400

        employee_name = data.get("employee_name")
        department = data.get("department")
        email = data.get("email")
        phone = data.get("phone")
        status = data.get("status", "Active")

        if not employee_name or not department or not phone:
            return jsonify({
                "success": False,
                "message": "Name, department and phone are required"
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE employees
            SET
                employee_name = %s,
                department = %s,
                email = %s,
                phone = %s,
                status = %s
            WHERE employee_id = %s
        """, (
            employee_name,
            department,
            email,
            phone,
            status,
            employee_id
        ))

        if cursor.rowcount == 0:
            return jsonify({
                "success": False,
                "message": "Employee not found or no changes made"
            }), 404

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Employee updated successfully"
        })

    except Exception as e:
        if connection:
            connection.rollback()
        print("Update employee error:", e)
        return jsonify({
            "success": False,
            "message": "Unable to update employee",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()
# =========================================================
# REMOVE / DEACTIVATE EMPLOYEE
# =========================================================

@employee_bp.route("/<employee_id>", methods=["DELETE"])
def deactivate_employee(employee_id):

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE employees
            SET status = 'Inactive'
            WHERE employee_id = %s
        """, (employee_id,))

        if cursor.rowcount == 0:

            return jsonify({
                "success": False,
                "message": "Employee not found"
            }), 404

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Employee deactivated successfully"
        })

    except Exception as e:

        if connection:
            connection.rollback()

        print("Deactivate employee error:", e)

        return jsonify({
            "success": False,
            "message": "Unable to deactivate employee",
            "error": str(e)
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()