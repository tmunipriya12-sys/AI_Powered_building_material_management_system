from flask import Blueprint, jsonify
from db import get_db_connection

employee_dashboard_bp = Blueprint(
    "employee_dashboard",
    __name__,
    url_prefix="/api/employee/dashboard"
)

@employee_dashboard_bp.route("/", methods=["GET"])
@employee_dashboard_bp.route("", methods=["GET"])
def dashboard():

    conn=get_db_connection()
    cursor=conn.cursor(dictionary=True)

    cursor.execute("""
    SELECT COUNT(*) total
    FROM deliveries
    WHERE DATE(delivery_date)=CURDATE()
    """)
    today=cursor.fetchone()["total"]

    cursor.execute("""
    SELECT COUNT(*) total
    FROM orders
    WHERE status='Pending'
    """)
    pending=cursor.fetchone()["total"]

    cursor.execute("""
    SELECT COUNT(*) total
    FROM deliveries
    WHERE status='Delivered'
    """)
    completed=cursor.fetchone()["total"]

    cursor.execute("""
    SELECT COUNT(DISTINCT driver_id) total
    FROM deliveries
    WHERE status!='Delivered'
    """)
    drivers=cursor.fetchone()["total"]

    cursor.execute("""
    SELECT
        d.delivery_id,
        c.customer_name,
        dr.driver_name,
        d.status
    FROM deliveries d
    JOIN orders o ON d.order_id=o.order_id
    JOIN customers c ON o.customer_id=c.customer_id
    LEFT JOIN drivers dr ON d.driver_id=dr.driver_id
    ORDER BY d.delivery_date DESC
    LIMIT 5
    """)
    recent=cursor.fetchall()

    cursor.execute("""
    SELECT
        o.order_id,
        c.customer_name,
        o.materials
    FROM orders o
    JOIN customers c ON o.customer_id=c.customer_id
    WHERE o.status='Pending'
    LIMIT 5
    """)
    tasks=cursor.fetchall()

    cursor.close()
    conn.close()

    return jsonify({
        "success":True,
        "data":{
            "today_deliveries":today,
            "pending_orders":pending,
            "completed":completed,
            "assigned_drivers":drivers,
            "recent":recent,
            "pending_tasks":tasks
        }
    })