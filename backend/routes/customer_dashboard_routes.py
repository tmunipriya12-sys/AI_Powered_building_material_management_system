from flask import Blueprint, jsonify
from db import get_db_connection

customer_dashboard_bp = Blueprint(
    "customer_dashboard",
    __name__,
    url_prefix="/api/customer/dashboard"
)

@customer_dashboard_bp.route("/<int:customer_id>", methods=["GET"])
def dashboard(customer_id):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # 1. Fetch Customer Info
        cursor.execute("""
            SELECT 
                customer_id,
                customer_name,
                IFNULL(email, '-') AS email,
                IFNULL(phone, '-') AS phone,
                IFNULL(location, 'Bengaluru') AS location,
                IFNULL(DATE_FORMAT(created_at, '%Y'), '2026') AS member_since
            FROM customers
            WHERE customer_id = %s
        """, (customer_id,))
        customer = cursor.fetchone()

        if not customer:
            return jsonify({"success": False, "message": "Customer not found"}), 404

        # 2. Fetch Orders (Resolving dynamic status from delivery checkpoints)
        cursor.execute("""
            SELECT 
                o.order_id,
                IFNULL(o.materials, '-') AS materials,
                CAST(o.total_amount AS CHAR) AS total_amount,
                CASE 
                    WHEN LOWER(IFNULL(o.status, '')) = 'cancelled' THEN 'Cancelled'
                    WHEN LOWER(COALESCE(u.status, del.status, o.status)) = 'delivered' THEN 'Delivered'
                    WHEN LOWER(COALESCE(u.status, del.status, '')) IN ('dispatched', 'reached', 'in transit', 'in-transit') THEN 'In-Transit'
                    WHEN o.driver_id IS NOT NULL OR LOWER(COALESCE(del.status, o.status)) IN ('assigned', 'confirmed') THEN 'Assigned'
                    ELSE 'Pending'
                END AS resolved_status,
                IFNULL(DATE_FORMAT(o.order_date, '%d-%m-%Y'), '-') AS order_date,
                IFNULL(DATE_FORMAT(o.delivery_date, '%d-%m-%Y'), 'Pending') AS delivery_date
            FROM orders o
            LEFT JOIN deliveries del ON o.order_id = del.order_id
            LEFT JOIN (
                SELECT u1.delivery_id, u1.status
                FROM delivery_updates u1
                INNER JOIN (
                    SELECT delivery_id, MAX(update_id) AS max_id
                    FROM delivery_updates
                    GROUP BY delivery_id
                ) u2 ON u1.update_id = u2.max_id
            ) u ON del.delivery_id = u.delivery_id
            WHERE o.customer_id = %s
            ORDER BY o.order_date DESC, o.order_id DESC
        """, (customer_id,))
        orders = cursor.fetchall() or []

        # Format orders with consistent status keys
        clean_orders = []
        for o in orders:
            stat = str(o["resolved_status"] or "Pending")
            clean_orders.append({
                "order_id": str(o["order_id"]),
                "materials": str(o["materials"]),
                "total_amount": str(o["total_amount"]),
                "status": stat,
                "display_status": stat,
                "raw_status": stat,
                "order_date": str(o["order_date"]),
                "delivery_date": str(o["delivery_date"])
            })

        # 3. Active Delivery & Assigned Driver Info
        cursor.execute("""
            SELECT
                IFNULL(d.delivery_id, '') AS delivery_id,
                o.order_id,
                IFNULL(dr.driver_name, 'Assigning Driver...') AS driver_name,
                IFNULL(dr.phone_number, 'Pending') AS driver_phone,
                IFNULL(d.vehicle_number, 'Pending') AS vehicle_number,
                CASE 
                    WHEN LOWER(COALESCE(u.status, d.status, o.status)) = 'delivered' THEN 'Delivered'
                    WHEN LOWER(COALESCE(u.status, d.status, '')) IN ('dispatched', 'reached', 'in transit', 'in-transit') THEN 'In-Transit'
                    WHEN d.driver_id IS NOT NULL OR o.driver_id IS NOT NULL THEN 'Assigned'
                    ELSE 'Pending'
                END AS delivery_status,
                IFNULL(DATE_FORMAT(d.delivery_date, '%d-%m-%Y'), IFNULL(DATE_FORMAT(o.delivery_date, '%d-%m-%Y'), 'Pending')) AS delivery_date
            FROM orders o
            LEFT JOIN deliveries d ON o.order_id = d.order_id
            LEFT JOIN drivers dr ON (d.driver_id = dr.driver_id OR o.driver_id = dr.driver_id)
            LEFT JOIN (
                SELECT u1.delivery_id, u1.status
                FROM delivery_updates u1
                INNER JOIN (
                    SELECT delivery_id, MAX(update_id) AS max_id
                    FROM delivery_updates
                    GROUP BY delivery_id
                ) u2 ON u1.update_id = u2.max_id
            ) u ON d.delivery_id = u.delivery_id
            WHERE o.customer_id = %s
              AND LOWER(IFNULL(o.status, '')) NOT IN ('delivered', 'cancelled')
            ORDER BY o.order_date DESC
            LIMIT 1
        """, (customer_id,))
        delivery = cursor.fetchone()

        clean_delivery = None
        if delivery:
            clean_delivery = {
                "delivery_id": str(delivery["delivery_id"]),
                "order_id": str(delivery["order_id"]),
                "driver_name": str(delivery["driver_name"]),
                "driver_phone": str(delivery["driver_phone"]),
                "vehicle_number": str(delivery["vehicle_number"]),
                "delivery_status": str(delivery["delivery_status"]),
                "delivery_date": str(delivery["delivery_date"])
            }

        # 4. Total orders and completed counts
        total_orders = len(clean_orders)
        total_delivered = sum(1 for o in clean_orders if o["status"] == "Delivered")

        return jsonify({
            "success": True,
            "data": {
                "customer": customer,
                "orders": clean_orders,
                "delivery": clean_delivery,
                "stats": {
                    "total_orders": total_orders,
                    "total_delivered": total_delivered,
                    "member_since": str(customer.get("member_since") or "2026")
                }
            }
        }), 200

    except Exception as e:
        print("Backend Dashboard Error:", str(e))
        return jsonify({"success": False, "error": str(e)}), 500

    finally:
        if cursor: cursor.close()
        if conn: conn.close()