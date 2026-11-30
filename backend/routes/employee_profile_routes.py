from flask import Blueprint, jsonify, request
from db import get_db_connection

employee_profile_bp = Blueprint(
    "employee_profile",
    __name__,
    url_prefix="/api/employee/profile"
)

# -------------------------------
# GET EMPLOYEE PROFILE
# -------------------------------
@employee_profile_bp.route("/<int:emp_id>", methods=["GET"])
def get_profile(emp_id):

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            employee_id,
            employee_name,
            department,
            email,
            phone,
            IFNULL(address,'-') AS address,
            DATE_FORMAT(joining_date,'%d-%m-%Y') AS joining_date
        FROM employees
        WHERE employee_id=%s
    """,(emp_id,))

    employee = cursor.fetchone()

    cursor.close()
    conn.close()

    return jsonify({
        "success":True,
        "data":employee
    })


# -------------------------------
# CHANGE PASSWORD
# -------------------------------
@employee_profile_bp.route("/password/<int:emp_id>", methods=["PUT"])
def change_password(emp_id):

    data = request.json

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT password
        FROM employees
        WHERE employee_id=%s
    """,(emp_id,))

    emp = cursor.fetchone()

    if not emp:
        return jsonify({
            "success":False,
            "message":"Employee not found"
        }),404

    if emp["password"] != data["current_password"]:
        return jsonify({
            "success":False,
            "message":"Current password is incorrect"
        }),400

    cursor.execute("""
        UPDATE employees
        SET password=%s
        WHERE employee_id=%s
    """,(data["new_password"],emp_id))

    conn.commit()

    cursor.close()
    conn.close()

    return jsonify({
        "success":True,
        "message":"Password updated successfully"
    })