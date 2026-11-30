from flask import Blueprint, jsonify
from db import get_db_connection

dashboard_bp = Blueprint(
    "dashboard",
    __name__,
    url_prefix="/api/dashboard"
)

@dashboard_bp.route("/summary", methods=["GET"])
def dashboard_summary():
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # ---------------------------------------------
        # 1. TOTAL CUSTOMERS (Registered + Historical)
        # ---------------------------------------------
        cursor.execute("SELECT COUNT(*) AS count FROM customers")
        reg_count = cursor.fetchone()["count"] or 0

        cursor.execute("SELECT COUNT(*) AS count FROM customer_data")
        hist_count = cursor.fetchone()["count"] or 0

        total_customers = reg_count + hist_count

        # ---------------------------------------------
        # 2. TOTAL EMPLOYEES
        # ---------------------------------------------
        cursor.execute("SELECT COUNT(*) AS total_employees FROM employees")
        emp_res = cursor.fetchone()
        total_employees = emp_res["total_employees"] if emp_res else 0

        # ---------------------------------------------
        # 3. TOTAL PRODUCTS
        # ---------------------------------------------
        cursor.execute("SELECT COUNT(*) AS total_products FROM product")
        prod_res = cursor.fetchone()
        total_products = prod_res["total_products"] if prod_res else 0

        # ---------------------------------------------
        # 4. TOTAL ORDERS
        # ---------------------------------------------
        cursor.execute("SELECT COUNT(*) AS total_orders FROM orders")
        order_res = cursor.fetchone()
        total_orders = order_res["total_orders"] if order_res else 0

        # ---------------------------------------------
        # 5. PENDING DELIVERIES
        # ---------------------------------------------
        cursor.execute("""
            SELECT COUNT(*) AS pending_deliveries 
            FROM deliveries 
            WHERE LOWER(status) NOT IN ('delivered', 'completed', 'cancelled')
        """)
        deliv_res = cursor.fetchone()
        pending_deliveries = deliv_res["pending_deliveries"] if deliv_res else 0

        # ---------------------------------------------
        # 6. LOW STOCK ALERTS (From inventory_current)
        # ---------------------------------------------
        cursor.execute("""
            SELECT COUNT(*) AS low_stock_alerts
            FROM inventory_current
            WHERE current_stock <= reorder_level
        """)
        stock_res = cursor.fetchone()
        low_stock_alerts = stock_res["low_stock_alerts"] if stock_res else 0

        # ---------------------------------------------
        # 7. INVENTORY STATUS PERCENTAGE
        # ---------------------------------------------
        if total_products > 0:
            inventory_status = round(
                ((total_products - low_stock_alerts) / total_products) * 100
            )
        else:
            inventory_status = 100

        # ---------------------------------------------
        # 8. MONTHLY REVENUE (Calculated directly from `orders`)
        # ---------------------------------------------
        cursor.execute("""
            SELECT 
                YEAR(order_date) AS order_year,
                MONTH(order_date) AS order_month,
                SUM(total_amount) AS monthly_revenue
            FROM orders
            WHERE LOWER(status) NOT IN ('cancelled')
            GROUP BY YEAR(order_date), MONTH(order_date)
            ORDER BY order_year DESC, order_month DESC
            LIMIT 1
        """)
        rev_row = cursor.fetchone()

        if rev_row and rev_row["monthly_revenue"] is not None:
            monthly_revenue = float(rev_row["monthly_revenue"])
            revenue_year = rev_row["order_year"]
            revenue_month = rev_row["order_month"]
        else:
            # If orders has no dates or records, sum all total_amount as fallback
            cursor.execute("SELECT IFNULL(SUM(total_amount), 0) AS total FROM orders WHERE LOWER(status) NOT IN ('cancelled')")
            fallback = cursor.fetchone()
            monthly_revenue = float(fallback["total"]) if fallback else 0
            revenue_year = None
            revenue_month = None

        # ---------------------------------------------
        # RESPONSE
        # ---------------------------------------------
        return jsonify({
            "success": True,
            "data": {
                "totalCustomers": total_customers,
                "totalEmployees": total_employees,
                "totalProducts": total_products,
                "totalOrders": total_orders,
                "pendingDeliveries": pending_deliveries,
                "monthlyRevenue": monthly_revenue,
                "revenueYear": revenue_year,
                "revenueMonth": revenue_month,
                "lowStockAlerts": low_stock_alerts,
                "inventoryStatus": inventory_status
            }
        }), 200

    except Exception as e:
        print("Dashboard summary error:", e)
        return jsonify({
            "success": False,
            "message": "Unable to load dashboard data",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()