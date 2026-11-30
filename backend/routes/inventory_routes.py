from flask import Blueprint, jsonify, request
from db import get_db_connection

inventory_bp = Blueprint("inventory", __name__, url_prefix="/api/inventory")

# =========================================================
# GET INVENTORY SUMMARY STATS
# =========================================================
@inventory_bp.route("/summary", methods=["GET"])
def get_inventory_summary():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT 
                COUNT(*) AS total_items,
                IFNULL(SUM(current_stock), 0) AS total_quantity
            FROM inventory_current
        """)
        totals = cursor.fetchone() or {"total_items": 0, "total_quantity": 0}

        cursor.execute("""
            SELECT COUNT(*) AS low_stock_count
            FROM inventory_current
            WHERE current_stock <= reorder_level
        """)
        low_res = cursor.fetchone()
        low_stock = low_res["low_stock_count"] if low_res else 0

        cursor.execute("""
            SELECT COUNT(*) AS reorder_count
            FROM inventory_current
            WHERE current_stock <= (reorder_level / 2)
        """)
        reorder_res = cursor.fetchone()
        reorder_count = reorder_res["reorder_count"] if reorder_res else 0

        total_items = totals["total_items"]
        health = round(((total_items - low_stock) / total_items) * 100) if total_items > 0 else 100

        return jsonify({
            "success": True,
            "data": {
                "total_quantity": totals["total_quantity"],
                "low_stock_alerts": low_stock,
                "reorder_required": reorder_count,
                "inventory_health": f"{health}%"
            }
        }), 200

    except Exception as e:
        print("Inventory summary error:", e)
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


# =========================================================
# GET ALL INVENTORY CURRENT (Fixed: Aliased updated_at as last_updated)
# =========================================================
@inventory_bp.route("/", methods=["GET"])
def get_inventory():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT 
                i.product_id,
                p.product_name,
                p.unit,
                p.image,
                p.description,
                i.current_stock,
                i.reorder_level,
                i.updated_at AS last_updated
            FROM inventory_current i
            LEFT JOIN product p ON i.product_id = p.product_id
            ORDER BY i.product_id ASC
        """)
        items = cursor.fetchall() or []

        for item in items:
            stock = item["current_stock"] or 0
            reorder = item["reorder_level"] or 0

            if stock <= (reorder / 2):
                item["status"] = "Reorder"
                item["status_class"] = "inactive-status"
            elif stock <= reorder:
                item["status"] = "Low Stock"
                item["status_class"] = "inactive-status"
            else:
                item["status"] = "Healthy"
                item["status_class"] = "active-status"

        return jsonify({
            "success": True,
            "data": items
        }), 200

    except Exception as e:
        print("Get inventory error:", e)
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


# =========================================================
# GET SINGLE INVENTORY RECORD (Fixed: Aliased updated_at as last_updated)
# =========================================================
@inventory_bp.route("/<pid>", methods=["GET"])
def get_inventory_item(pid):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT 
                i.product_id,
                p.product_name,
                p.unit,
                p.image,
                p.description,
                i.current_stock,
                i.reorder_level,
                i.updated_at AS last_updated
            FROM inventory_current i
            LEFT JOIN product p ON i.product_id = p.product_id
            WHERE i.product_id = %s
        """, (pid,))
        item = cursor.fetchone()

        if not item:
            return jsonify({"success": False, "message": "Item not found"}), 404

        stock = item["current_stock"] or 0
        reorder = item["reorder_level"] or 0
        item["status"] = "Low Stock" if stock <= reorder else "Healthy"

        return jsonify({"success": True, "data": item}), 200

    except Exception as e:
        print("Get inventory item error:", e)
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


# =========================================================
# UPDATE INVENTORY CURRENT STOCK & REORDER LEVEL
# =========================================================
@inventory_bp.route("/<pid>", methods=["PUT"])
def update_inventory_stock(pid):
    conn = None
    cursor = None
    try:
        data = request.get_json() or {}
        new_stock = data.get("current_stock")
        new_reorder = data.get("reorder_level")

        if new_stock is None:
            return jsonify({"success": False, "message": "Current stock value is required."}), 400

        conn = get_db_connection()
        cursor = conn.cursor()

        if new_reorder is not None:
            cursor.execute("""
                UPDATE inventory_current
                SET current_stock = %s, reorder_level = %s, updated_at = CURRENT_TIMESTAMP
                WHERE product_id = %s
            """, (new_stock, new_reorder, pid))
        else:
            cursor.execute("""
                UPDATE inventory_current
                SET current_stock = %s, updated_at = CURRENT_TIMESTAMP
                WHERE product_id = %s
            """, (new_stock, pid))

        conn.commit()
        return jsonify({"success": True, "message": "Inventory stock updated successfully."}), 200

    except Exception as e:
        if conn: conn.rollback()
        print("Update inventory error:", e)
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()