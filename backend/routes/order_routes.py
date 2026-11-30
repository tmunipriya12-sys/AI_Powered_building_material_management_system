from flask import Blueprint, jsonify, request
from db import get_db_connection
from datetime import date

order_bp = Blueprint("order", __name__, url_prefix="/api/orders")

# --------------------------------------------------
# GET ORDERS FOR SPECIFIC CUSTOMER
# --------------------------------------------------
@order_bp.route("/customer/<cid>", methods=["GET"])
def get_customer_orders(cid):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                o.order_id,
                o.customer_id,
                o.materials,
                CAST(o.total_amount AS CHAR) AS total_amount,
                DATE_FORMAT(o.order_date, '%Y-%m-%d') AS order_date,
                DATE_FORMAT(o.delivery_date, '%Y-%m-%d') AS delivery_date,
                o.status,
                IFNULL(del.status, o.status) AS delivery_status,
                IFNULL(d.driver_name, 'Not Assigned') AS driver
            FROM orders o
            LEFT JOIN drivers d ON o.driver_id = d.driver_id
            LEFT JOIN deliveries del ON o.order_id = del.order_id
            WHERE o.customer_id = %s
            ORDER BY o.order_date DESC, o.order_id DESC
        """, (cid,))
        orders = cursor.fetchall()
        cursor.close()
        conn.close()

        return jsonify({"success": True, "data": orders})
    except Exception as e:
        cursor.close()
        conn.close()
        print("Error fetching customer orders:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500
# --------------------------------------------------
# GET ALL ORDERS
# --------------------------------------------------
# --------------------------------------------------
# GET ALL ORDERS (WITH DYNAMIC IN-TRANSIT & DELIVERED STATUS)
# --------------------------------------------------
@order_bp.route("", methods=["GET"])
@order_bp.route("/", methods=["GET"])
def get_orders():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                o.order_id,
                IFNULL(c.customer_name, 'Guest / Manual') AS customer_name,
                o.materials,
                CAST(o.total_amount AS CHAR) AS total_amount,
                DATE_FORMAT(o.order_date, '%Y-%m-%d') AS order_date,
                DATE_FORMAT(o.delivery_date, '%Y-%m-%d') AS delivery_date,
                IFNULL(d.driver_name, 'Not Assigned') AS driver,
                o.driver_id,
                -- Dynamic status lifecycle
                CASE
                    WHEN LOWER(IFNULL(o.status, '')) = 'cancelled' THEN 'Cancelled'
                    WHEN LOWER(COALESCE(u.status, del.status, o.status)) = 'delivered' THEN 'Delivered'
                    WHEN LOWER(COALESCE(u.status, '')) IN ('dispatched', 'reached', 'in transit', 'in-transit') THEN 'In-Transit'
                    WHEN o.driver_id IS NOT NULL OR LOWER(COALESCE(del.status, o.status)) IN ('assigned', 'confirmed') THEN 'Assigned'
                    ELSE 'Pending'
                END AS status
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.customer_id
            LEFT JOIN drivers d ON o.driver_id = d.driver_id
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
            ORDER BY o.order_date DESC, o.order_id DESC
        """)
        data = cursor.fetchall() or []
        cursor.close()
        conn.close()

        return jsonify({"success": True, "data": data})

    except Exception as e:
        cursor.close()
        conn.close()
        print("Orders Fetch Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500


# --------------------------------------------------
# CREATE MANUAL / PHONE ORDER
# --------------------------------------------------
@order_bp.route("", methods=["POST"])
@order_bp.route("/", methods=["POST"])
def create_order():
    data = request.json or {}
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        customer_id = data.get("customer_id")
        customer_name = data.get("customer_name", "").strip()
        customer_phone = data.get("customer_phone", "").strip()

        # 1. Customer check using `phone`
        if not customer_id:
            if customer_phone:
                cursor.execute("SELECT customer_id FROM customers WHERE phone = %s LIMIT 1", (customer_phone,))
            else:
                cursor.execute("SELECT customer_id FROM customers WHERE customer_name = %s LIMIT 1", (customer_name,))
            
            existing = cursor.fetchone()

            if existing:
                customer_id = existing["customer_id"]
            else:
                cursor.execute("""
                    INSERT INTO customers (customer_name, phone, email, status)
                    VALUES (%s, %s, NULL, 'Active')
                """, (customer_name, customer_phone if customer_phone else None))
                conn.commit()
                customer_id = cursor.lastrowid

        # 2. Next Order ID
        cursor.execute("SELECT order_id FROM orders ORDER BY order_id DESC LIMIT 1")
        last_order = cursor.fetchone()
        if last_order and str(last_order["order_id"]).startswith("ORD"):
            last_num = int(str(last_order["order_id"]).replace("ORD", ""))
            new_order_id = f"ORD{last_num + 1}"
        else:
            new_order_id = "ORD1001"

        driver_id = data.get("driver_id") or None
        delivery_date = data.get("delivery_date") or None
        status = "Confirmed" if driver_id else "Pending"

        # 3. Insert into orders table
        cursor.execute("""
            INSERT INTO orders (order_id, customer_id, materials, total_amount, order_date, delivery_date, status, driver_id)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            new_order_id,
            customer_id,
            data["materials"],
            data["total_amount"],
            data["order_date"],
            delivery_date,
            status,
            driver_id
        ))

        # 4. Immediate sync to deliveries if driver is assigned
        if driver_id and delivery_date:
            delivery_id = "DEL" + str(new_order_id).replace("ORD", "")
            cursor.execute("""
                INSERT INTO deliveries
                (delivery_id, order_id, driver_id, vehicle_number, delivery_date, status, notes, created_at)
                VALUES (%s, %s, %s, '', %s, 'Assigned', '', NOW())
            """, (delivery_id, new_order_id, driver_id, delivery_date))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({"success": True, "message": "Order saved successfully", "order_id": new_order_id})

    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        print("Create Order Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500


# --------------------------------------------------
# GET SINGLE ORDER
# --------------------------------------------------
@order_bp.route("/<oid>", methods=["GET"])
def get_order(oid):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            o.order_id,
            o.customer_id,
            o.materials,
            CAST(o.total_amount AS CHAR) AS total_amount,
            DATE_FORMAT(o.order_date, '%Y-%m-%d') AS order_date,
            DATE_FORMAT(o.delivery_date, '%Y-%m-%d') AS delivery_date,
            o.status,
            IFNULL(c.customer_name, 'Guest / Unregistered') AS customer_name,
            IFNULL(c.phone, '-') AS phone_number,
            IFNULL(c.location, '-') AS city,
            IFNULL(d.driver_name, 'Not Assigned') AS driver,
            o.driver_id
        FROM orders o
        LEFT JOIN customers c ON o.customer_id = c.customer_id
        LEFT JOIN drivers d ON o.driver_id = d.driver_id
        WHERE o.order_id = %s
    """, (oid,))
    order = cursor.fetchone()
    cursor.close()
    conn.close()

    return jsonify({"success": True, "data": order})


# --------------------------------------------------
# ASSIGN / UNASSIGN DRIVER & SYNC DELIVERIES
# --------------------------------------------------
@order_bp.route("/assign/<oid>", methods=["PUT"])
def assign_driver(oid):
    data = request.json or {}
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    driver_id = data.get("driver_id")
    delivery_date = data.get("delivery_date")

    if not driver_id or driver_id in ("null", "", "None"):
        driver_id = None
        order_status = "Pending"
    else:
        order_status = "Confirmed"

    try:
        # 1. Update Order in orders table
        cursor.execute("""
            UPDATE orders
            SET driver_id = %s,
                delivery_date = %s,
                status = %s
            WHERE order_id = %s
        """, (driver_id, delivery_date if delivery_date else None, order_status, oid))

        # 2. Sync deliveries table
        if driver_id:
            cursor.execute("SELECT delivery_id FROM deliveries WHERE order_id = %s", (oid,))
            existing = cursor.fetchone()

            if existing:
                cursor.execute("""
                    UPDATE deliveries
                    SET driver_id = %s,
                        delivery_date = %s,
                        status = 'Assigned'
                    WHERE order_id = %s
                """, (driver_id, delivery_date if delivery_date else None, oid))
            else:
                delivery_id = "DEL" + str(oid).replace("ORD", "")
                cursor.execute("""
                    INSERT INTO deliveries
                    (delivery_id, order_id, driver_id, vehicle_number, delivery_date, status, notes, created_at)
                    VALUES (%s, %s, %s, '', %s, 'Assigned', '', NOW())
                """, (
                    delivery_id,
                    oid,
                    driver_id,
                    delivery_date if delivery_date else None
                ))
        else:
            # If unassigned back to None, remove the pending run from deliveries
            cursor.execute("DELETE FROM deliveries WHERE order_id = %s", (oid,))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({"success": True, "message": "Driver assignment synced with deliveries", "status": order_status})

    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        print("Driver assign error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500


# --------------------------------------------------
# CANCEL ORDER & AUTOMATICALLY REMOVE DELIVERY
# --------------------------------------------------
@order_bp.route("/cancel/<oid>", methods=["PUT"])
def cancel_order(oid):
    today_str = date.today().strftime('%Y-%m-%d')
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        # 1. Mark Order as Cancelled and clear its assigned driver
        cursor.execute("""
            UPDATE orders
            SET status = 'Cancelled',
                delivery_date = %s,
                driver_id = NULL
            WHERE order_id = %s
        """, (today_str, oid))

        # 2. Find associated delivery_id to clean up timeline tracking
        cursor.execute("SELECT delivery_id FROM deliveries WHERE order_id = %s", (oid,))
        delivery = cursor.fetchone()

        if delivery:
            delivery_id = delivery[0] if isinstance(delivery, tuple) else delivery.get("delivery_id")
            # Delete any checkpoints in delivery_updates for this delivery
            try:
                cursor.execute("DELETE FROM delivery_updates WHERE delivery_id = %s", (delivery_id,))
            except Exception:
                pass

        # 3. Automatically remove the delivery record completely
        cursor.execute("DELETE FROM deliveries WHERE order_id = %s", (oid,))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            "success": True,
            "message": f"Order {oid} cancelled and delivery removed successfully",
            "cancelled_date": today_str
        })

    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        print("Cancel order error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500
# --------------------------------------------------
# PERMANENTLY DELETE ORDER & ASSOCIATED DELIVERIES
# --------------------------------------------------
@order_bp.route("/<oid>", methods=["DELETE"])
def delete_order_permanent(oid):
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("DELETE FROM deliveries WHERE order_id = %s", (oid,))
        cursor.execute("DELETE FROM orders WHERE order_id = %s", (oid,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": f"Order {oid} deleted permanently"})
    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        return jsonify({"success": False, "message": str(e)}), 500


