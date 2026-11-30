from flask import Blueprint, jsonify, request
from db import get_db_connection

employee_task_bp = Blueprint(
    "employee_task",
    __name__,
    url_prefix="/api/employee/tasks"
)

# --------------------------------------------------
# GET ALL EMPLOYEE TASKS
# --------------------------------------------------
@employee_task_bp.route("", methods=["GET"])
@employee_task_bp.route("/", methods=["GET"])
def tasks():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                o.order_id,
                IFNULL(c.customer_name, 'Guest') AS customer_name,
                IFNULL(c.phone, '-') AS phone,
                o.materials,
                CAST(o.total_amount AS CHAR) AS total_amount,
                IFNULL(d.driver_name, 'Not Assigned') AS driver_name,
                o.driver_id,
                IFNULL(d.status, 'Unassigned') AS driver_status,
                CASE 
                    WHEN LOWER(IFNULL(del.status, o.status)) = 'delivered' THEN 'Delivered'
                    WHEN o.driver_id IS NOT NULL THEN 'In-Transit'
                    ELSE 'Pending'
                END AS status,
                DATE_FORMAT(o.delivery_date, '%Y-%m-%d') AS delivery_date
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.customer_id
            LEFT JOIN drivers d ON o.driver_id = d.driver_id
            LEFT JOIN deliveries del ON o.order_id = del.order_id
            ORDER BY o.order_date DESC, o.order_id DESC
        """)

        data = cursor.fetchall() or []
        cursor.close()
        conn.close()

        return jsonify({
            "success": True,
            "data": data
        })

    except Exception as e:
        cursor.close()
        conn.close()
        print("Tasks fetch error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500


# --------------------------------------------------
# ASSIGN DRIVER & SYNC DELIVERIES
# --------------------------------------------------
@employee_task_bp.route("/assign/<oid>", methods=["PUT"])
def assign(oid):
    data = request.json or {}
    driver_id = data.get("driver_id") or None
    delivery_date = data.get("delivery_date") or None

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        # Update order
        cursor.execute("""
            UPDATE orders
            SET
                driver_id = %s,
                delivery_date = %s,
                status = CASE WHEN %s IS NOT NULL THEN 'Confirmed' ELSE 'Pending' END
            WHERE order_id = %s
        """, (driver_id, delivery_date, driver_id, oid))

        # Sync deliveries table
        if driver_id and delivery_date:
            cursor.execute("""
                INSERT INTO deliveries
                (delivery_id, order_id, driver_id, delivery_date, status)
                VALUES (
                    CONCAT('DEL', RIGHT(%s, 4)),
                    %s,
                    %s,
                    %s,
                    'Assigned'
                )
                ON DUPLICATE KEY UPDATE
                    driver_id = VALUES(driver_id),
                    delivery_date = VALUES(delivery_date),
                    status = 'Assigned'
            """, (oid, oid, driver_id, delivery_date))
        elif not driver_id:
            cursor.execute("DELETE FROM deliveries WHERE order_id = %s", (oid,))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({"success": True, "message": "Task updated successfully"})

    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        print("Assign error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500


# --------------------------------------------------
# UPDATE DRIVER AVAILABILITY (ACTIVE / ON LEAVE)
# --------------------------------------------------
@employee_task_bp.route("/driver-status/<driver_id>", methods=["PUT"])
def update_driver_status(driver_id):
    data = request.json or {}
    new_status = data.get("status", "Active")

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            UPDATE drivers 
            SET status = %s 
            WHERE driver_id = %s
        """, (new_status, driver_id))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({"success": True, "message": f"Driver marked as {new_status}"})

    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        print("Driver status error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500