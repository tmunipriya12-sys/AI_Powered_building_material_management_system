from flask import Blueprint, jsonify, request
from db import get_db_connection
import re

delivery_bp = Blueprint("delivery", __name__, url_prefix="/api/deliveries")

def parse_materials(raw_string):
    """Parses raw string like 'P Sand (6 Ton), Bricks (8 inch) (8 Brick)' into objects"""
    if not raw_string or raw_string == "-":
        return []
    items = []
    for part in raw_string.split(","):
        trimmed = part.strip()
        match = re.match(r"^(.*?)(?:\s*[-:]|\s*\()\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)\)?$", trimmed)
        if match:
            items.append({
                "material": match.group(1).strip(),
                "quantity": match.group(2).strip(),
                "unit": match.group(3).strip()
            })
        else:
            items.append({
                "material": trimmed,
                "quantity": "-",
                "unit": "-"
            })
    return items


# =====================================================
# 1. EMPLOYEE - GET ACTIVE DELIVERIES (EXCLUDES DELIVERED)
# =====================================================
# =====================================================
# 1. EMPLOYEE - GET ACTIVE DELIVERIES
# =====================================================
@delivery_bp.route("/employee", methods=["GET"])
def get_employee_deliveries():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                d.delivery_id,
                d.order_id,
                IFNULL(c.customer_name, 'Guest') AS customer_name,
                IFNULL(c.location, 'Bengaluru') AS address,
                IFNULL(c.phone, '-') AS phone,
                IFNULL(dr.driver_name, 'Not Assigned') AS driver_name,
                IFNULL(d.vehicle_number, '-') AS vehicle_number,
                DATE_FORMAT(d.delivery_date, '%Y-%m-%d') AS delivery_date,
                CAST(d.delivery_time AS CHAR) AS delivery_time,
                -- Map active transit checkpoints to "In-Transit"
                CASE 
                    WHEN LOWER(COALESCE(u.status, d.status)) IN ('dispatched', 'reached', 'assigned', 'in transit', 'in-transit') THEN 'In-Transit'
                    WHEN LOWER(COALESCE(u.status, d.status)) = 'delivered' THEN 'Delivered'
                    ELSE 'Pending'
                END AS status,
                COALESCE(u.status, d.status, 'Pending') AS raw_status,
                IFNULL(u.current_location, '') AS current_location,
                IFNULL(d.notes, '') AS notes
            FROM deliveries d
            LEFT JOIN orders o ON d.order_id = o.order_id
            LEFT JOIN customers c ON o.customer_id = c.customer_id
            LEFT JOIN drivers dr ON d.driver_id = dr.driver_id
            LEFT JOIN (
                SELECT u1.delivery_id, u1.status, u1.current_location
                FROM delivery_updates u1
                INNER JOIN (
                    SELECT delivery_id, MAX(update_id) AS max_id
                    FROM delivery_updates
                    GROUP BY delivery_id
                ) u2 ON u1.update_id = u2.max_id
            ) u ON d.delivery_id = u.delivery_id
            WHERE LOWER(COALESCE(u.status, d.status)) NOT IN ('delivered', 'cancelled')
              AND LOWER(IFNULL(o.status, '')) != 'cancelled'
            ORDER BY d.delivery_date DESC, d.delivery_id DESC
        """)
        deliveries = cursor.fetchall() or []
        cursor.close()
        conn.close()

        return jsonify({"success": True, "data": deliveries})
    except Exception as e:
        cursor.close()
        conn.close()
        return jsonify({"success": False, "message": str(e)}), 500


# =====================================================
# 2. EMPLOYEE - SINGLE DELIVERY DETAILS
# =====================================================
@delivery_bp.route("/employee/<delivery_id>", methods=["GET"])
def get_employee_delivery_detail(delivery_id):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                d.delivery_id,
                d.order_id,
                d.driver_id,
                d.vehicle_number,
                DATE_FORMAT(d.delivery_date, '%Y-%m-%d') AS delivery_date,
                CAST(d.delivery_time AS CHAR) AS delivery_time,
                d.status,
                d.notes,
                IFNULL(c.customer_name, 'Guest') AS customer_name,
                IFNULL(c.phone, '-') AS phone,
                IFNULL(c.location, 'Bengaluru') AS address,
                IFNULL(o.materials, '-') AS materials,
                CAST(o.total_amount AS CHAR) AS total_amount,
                IFNULL(dr.driver_name, 'Not Assigned') AS driver_name
            FROM deliveries d
            LEFT JOIN orders o ON d.order_id = o.order_id
            LEFT JOIN customers c ON o.customer_id = c.customer_id
            LEFT JOIN drivers dr ON d.driver_id = dr.driver_id
            WHERE d.delivery_id = %s
        """, (delivery_id,))
        delivery = cursor.fetchone()

        if not delivery:
            cursor.close()
            conn.close()
            return jsonify({"success": False, "message": "Delivery not found"}), 404

        delivery["items"] = parse_materials(delivery["materials"])

        try:
            cursor.execute("""
                SELECT 
                    status,
                    current_location,
                    DATE_FORMAT(update_time, '%h:%i %p') AS time_formatted,
                    DATE_FORMAT(update_time, '%Y-%m-%d') AS update_date,
                    DATE_FORMAT(update_time, '%d %b %Y') AS display_date
                FROM delivery_updates
                WHERE delivery_id = %s
                ORDER BY update_time ASC
            """, (delivery_id,))
            delivery["timeline_history"] = cursor.fetchall() or []
        except Exception:
            delivery["timeline_history"] = []

        cursor.close()
        conn.close()

        return jsonify({"success": True, "data": delivery})

    except Exception as e:
        cursor.close()
        conn.close()
        print("Employee Delivery Details Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500


# =====================================================
# 3. EMPLOYEE - UPDATE STATUS & DEDUCT INVENTORY
# =====================================================
@delivery_bp.route("/employee/<delivery_id>/status", methods=["POST"])
def update_delivery_checkpoint(delivery_id):
    data = request.json or {}
    status = (data.get("status") or "").strip()
    location = (data.get("location") or "").strip()
    eta = (data.get("eta") or "").strip()

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # 1. Fetch current delivery & order info
        cursor.execute("""
            SELECT 
                d.delivery_id,
                d.order_id,
                d.status AS current_delivery_status,
                o.status AS current_order_status,
                o.materials
            FROM deliveries d
            JOIN orders o ON d.order_id = o.order_id
            WHERE d.delivery_id = %s
        """, (delivery_id,))
        order_info = cursor.fetchone()

        if not order_info:
            cursor.close()
            conn.close()
            return jsonify({"success": False, "message": "Delivery record not found"}), 404

        previous_status = (order_info.get("current_delivery_status") or "").lower()

        # 2. Update deliveries status, ETA note, and actual delivery_date if delivered
        notes_update = f"ETA: {eta} mins" if eta else ""
        cursor.execute("""
            UPDATE deliveries
            SET status = %s,
                notes = CASE WHEN %s != '' THEN %s ELSE notes END,
                delivery_date = CASE WHEN LOWER(%s) = 'delivered' THEN CURDATE() ELSE delivery_date END
            WHERE delivery_id = %s
        """, (status, notes_update, notes_update, status, delivery_id))

        # 3. Update orders status and delivery_date if delivered
        cursor.execute("""
            UPDATE orders o
            JOIN deliveries d ON o.order_id = d.order_id
            SET o.status = %s,
                o.delivery_date = CASE WHEN LOWER(%s) = 'delivered' THEN CURDATE() ELSE o.delivery_date END
            WHERE d.delivery_id = %s
        """, (status, status, delivery_id))

        # 4. Log checkpoint
        try:
            cursor.execute("""
                INSERT INTO delivery_updates (delivery_id, status, current_location, update_time)
                VALUES (%s, %s, %s, NOW())
            """, (delivery_id, status, location))
        except Exception as log_err:
            print("Checkpoint log notice:", str(log_err))

        # 5. DEDUCT INVENTORY WHEN MARKED DELIVERED
        if status.lower() == "delivered" and previous_status != "delivered":
            materials_str = order_info.get("materials") or ""
            items = parse_materials(materials_str)

            for item in items:
                mat_name = item.get("material", "").strip()
                try:
                    qty = float(item.get("quantity", 0))
                except (ValueError, TypeError):
                    qty = 0

                if mat_name and qty > 0:
                    # Query 'product' table (singular), matching your database
                    cursor.execute("""
                        SELECT product_id 
                        FROM product 
                        WHERE LOWER(product_name) = LOWER(%s)
                           OR LOWER(%s) LIKE CONCAT('%%', LOWER(product_name), '%%')
                        LIMIT 1
                    """, (mat_name, mat_name))
                    prod = cursor.fetchone()

                    if prod:
                        target_pid = prod["product_id"]
                        cursor.execute("""
                            UPDATE inventory_current
                            SET current_stock = GREATEST(0, current_stock - %s),
                                updated_at = NOW()
                            WHERE product_id = %s
                        """, (qty, target_pid))

        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({
            "success": True,
            "message": "Delivery updated successfully and inventory deducted." if status.lower() == "delivered" else "Checkpoint logged successfully"
        })

    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        print("Checkpoint update & inventory error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500
# =====================================================
# 4. CUSTOMER - TRACK DELIVERY BY ORDER ID
# =====================================================
@delivery_bp.route("/track/<order_id>", methods=["GET"])
def track_customer_delivery(order_id):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                o.order_id,
                o.status AS order_status,
                DATE_FORMAT(o.order_date, '%Y-%m-%d') AS order_date,
                DATE_FORMAT(o.order_date, '%d %b %Y') AS order_date_formatted,
                DATE_FORMAT(o.delivery_date, '%d %b %Y') AS delivery_date_formatted,
                o.materials,
                CAST(o.total_amount AS CHAR) AS total_amount,
                IFNULL(c.customer_name, 'Valued Customer') AS customer_name,
                IFNULL(c.phone, '-') AS phone,
                IFNULL(c.location, 'Bengaluru') AS address,
                d.delivery_id,
                IFNULL(d.status, o.status) AS delivery_status,
                IFNULL(d.vehicle_number, 'Pending Allocation') AS vehicle_number,
                IFNULL(d.notes, 'ETA: On Schedule') AS notes,
                IFNULL(dr.driver_name, 'Driver Not Yet Assigned') AS driver_name
            FROM orders o
            LEFT JOIN customers c ON o.customer_id = c.customer_id
            LEFT JOIN deliveries d ON o.order_id = d.order_id
            LEFT JOIN drivers dr ON d.driver_id = dr.driver_id
            WHERE o.order_id = %s
        """, (order_id,))
        record = cursor.fetchone()

        if not record:
            cursor.close()
            conn.close()
            return jsonify({"success": False, "message": f"Order {order_id} not found."}), 404

        record["items"] = parse_materials(record["materials"])

        delivery_id = record.get("delivery_id")
        record["timeline_history"] = []

        if delivery_id:
            try:
                cursor.execute("""
                    SELECT 
                        status,
                        current_location,
                        DATE_FORMAT(update_time, '%h:%i %p') AS time_formatted,
                        DATE_FORMAT(update_time, '%Y-%m-%d') AS update_date,
                        DATE_FORMAT(update_time, '%d %b %Y') AS display_date
                    FROM delivery_updates
                    WHERE delivery_id = %s
                    ORDER BY update_time ASC
                """, (delivery_id,))
                record["timeline_history"] = cursor.fetchall() or []
            except Exception:
                pass

        cursor.close()
        conn.close()

        return jsonify({"success": True, "data": record})

    except Exception as e:
        cursor.close()
        conn.close()
        print("Track Order Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500


# =====================================================
# 5. ADMIN - GET ALL DELIVERIES
# =====================================================
@delivery_bp.route("", methods=["GET"])
@delivery_bp.route("/", methods=["GET"])
def get_deliveries():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                d.delivery_id,
                d.order_id,
                IFNULL(c.customer_name, 'Guest') AS customer_name,
                IFNULL(c.location, '-') AS address,
                IFNULL(c.phone, '-') AS phone,
                IFNULL(dr.driver_name, 'Not Assigned') AS driver_name,
                IFNULL(d.vehicle_number, '-') AS vehicle_number,
                DATE_FORMAT(d.delivery_date, '%Y-%m-%d') AS delivery_date,
                CAST(d.delivery_time AS CHAR) AS delivery_time,
                -- Map active checkpoints to "In-Transit"
                CASE 
                    WHEN LOWER(COALESCE(u.status, d.status)) IN ('dispatched', 'reached', 'assigned', 'in transit', 'in-transit') THEN 'In-Transit'
                    WHEN LOWER(COALESCE(u.status, d.status)) = 'delivered' THEN 'Delivered'
                    ELSE 'Pending'
                END AS status,
                COALESCE(u.status, d.status, 'Pending') AS raw_status,
                IFNULL(u.current_location, '') AS current_location,
                IFNULL(d.notes, '') AS notes
            FROM deliveries d
            LEFT JOIN orders o ON d.order_id = o.order_id
            LEFT JOIN customers c ON o.customer_id = c.customer_id
            LEFT JOIN drivers dr ON d.driver_id = dr.driver_id
            LEFT JOIN (
                SELECT u1.delivery_id, u1.status, u1.current_location
                FROM delivery_updates u1
                INNER JOIN (
                    SELECT delivery_id, MAX(update_id) AS max_id
                    FROM delivery_updates
                    GROUP BY delivery_id
                ) u2 ON u1.update_id = u2.max_id
            ) u ON d.delivery_id = u.delivery_id
            WHERE LOWER(IFNULL(o.status, '')) != 'cancelled'
            ORDER BY d.delivery_date DESC, d.delivery_id DESC
        """)
        data = cursor.fetchall() or []
        cursor.close()
        conn.close()

        return jsonify({"success": True, "data": data})
    except Exception as e:
        cursor.close()
        conn.close()
        return jsonify({"success": False, "message": str(e)}), 500
# =====================================================
# 6. ADMIN - GET SINGLE DELIVERY (VIEW & EDIT MODALS)
# =====================================================
@delivery_bp.route("/<delivery_id>", methods=["GET"])
def get_single_delivery(delivery_id):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                d.delivery_id,
                d.order_id,
                d.driver_id,
                IFNULL(d.vehicle_number, '') AS vehicle_number,
                DATE_FORMAT(d.delivery_date, '%Y-%m-%d') AS delivery_date,
                CAST(d.delivery_time AS CHAR) AS delivery_time,
                COALESCE(u.status, d.status, 'Pending') AS status,
                IFNULL(u.current_location, '') AS current_location,
                IFNULL(d.notes, '') AS notes,
                IFNULL(c.customer_name, 'Guest') AS customer_name,
                IFNULL(c.phone, '-') AS phone,
                IFNULL(c.location, '-') AS address,
                IFNULL(dr.driver_name, 'Not Assigned') AS driver_name
            FROM deliveries d
            LEFT JOIN orders o ON d.order_id = o.order_id
            LEFT JOIN customers c ON o.customer_id = c.customer_id
            LEFT JOIN drivers dr ON d.driver_id = dr.driver_id
            LEFT JOIN (
                SELECT u1.delivery_id, u1.status, u1.current_location
                FROM delivery_updates u1
                INNER JOIN (
                    SELECT delivery_id, MAX(update_id) AS max_id
                    FROM delivery_updates
                    GROUP BY delivery_id
                ) u2 ON u1.update_id = u2.max_id
            ) u ON d.delivery_id = u.delivery_id
            WHERE d.delivery_id = %s
        """, (delivery_id,))
        delivery = cursor.fetchone()
        cursor.close()
        conn.close()

        if not delivery:
            return jsonify({"success": False, "message": "Delivery record not found"}), 404

        return jsonify({"success": True, "data": delivery})
    except Exception as e:
        cursor.close()
        conn.close()
        return jsonify({"success": False, "message": str(e)}), 500


# =====================================================
# 7. ADMIN - UPDATE DELIVERY
# =====================================================
@delivery_bp.route("/<delivery_id>", methods=["PUT"])
def update_delivery(delivery_id):
    data = request.json or {}
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            UPDATE deliveries
            SET
                driver_id = %s,
                vehicle_number = %s,
                delivery_date = %s,
                delivery_time = %s,
                status = %s,
                notes = %s
            WHERE delivery_id = %s
        """, (
            data.get("driver_id"),
            data.get("vehicle_number") or "",
            data.get("delivery_date"),
            data.get("delivery_time"),
            data.get("status"),
            data.get("notes"),
            delivery_id
        ))

        cursor.execute("""
            UPDATE orders o
            JOIN deliveries d ON o.order_id = d.order_id
            SET
                o.driver_id = d.driver_id,
                o.delivery_date = d.delivery_date,
                o.status = CASE
                    WHEN d.status = 'Delivered' THEN 'Delivered'
                    WHEN d.status = 'Cancelled' THEN 'Cancelled'
                    ELSE 'Confirmed'
                END
            WHERE d.delivery_id = %s
        """, (delivery_id,))

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": "Delivery updated successfully"})
    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        return jsonify({"success": False, "message": str(e)}), 500


# =====================================================
# 8. ADMIN - DELETE DELIVERY
# =====================================================
@delivery_bp.route("/<delivery_id>", methods=["DELETE"])
def delete_delivery(delivery_id):
    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute("""
            UPDATE orders o
            JOIN deliveries d ON o.order_id = d.order_id
            SET
                o.driver_id = NULL,
                o.status = 'Pending'
            WHERE d.delivery_id = %s
        """, (delivery_id,))

        # Delete any tracking checkpoints for this delivery
        try:
            cursor.execute("DELETE FROM delivery_updates WHERE delivery_id = %s", (delivery_id,))
        except Exception:
            pass

        cursor.execute("DELETE FROM deliveries WHERE delivery_id = %s", (delivery_id,))

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({"success": True, "message": "Delivery deleted successfully"})
    except Exception as e:
        conn.rollback()
        cursor.close()
        conn.close()
        return jsonify({"success": False, "message": str(e)}), 500