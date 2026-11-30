from flask import Blueprint, jsonify, request
from db import get_db_connection

product_bp = Blueprint(
    "product",
    __name__,
    url_prefix="/api/products"
)
# ---------------------------------------------------
# GET SUMMARY STATS
# ---------------------------------------------------
@product_bp.route("/summary", methods=["GET"])
def get_summary():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    # 1. Total Products
    cursor.execute("SELECT COUNT(*) AS total FROM product")
    total = cursor.fetchone()["total"]

    # 2. Available Products (stock > 0)
    cursor.execute("SELECT COUNT(*) AS available FROM inventory_current WHERE current_stock > 0")
    available = cursor.fetchone()["available"]

    # 3. Low Stock Products (stock <= reorder_level)
    cursor.execute("SELECT COUNT(*) AS low_stock FROM inventory_current WHERE current_stock <= reorder_level")
    low_stock = cursor.fetchone()["low_stock"]

    cursor.close()
    conn.close()

    return jsonify({
        "total": total,
        "available": available,
        "low_stock": low_stock
    })
# ---------------------------------------------------
# GET ALL PRODUCTS
# ---------------------------------------------------
@product_bp.route("/", methods=["GET"])
def get_products():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    # Removed WHERE clause and (pid,) so all products are fetched
    cursor.execute("""
        SELECT
            p.product_id,
            p.product_name,
            p.unit,
            p.price_per_unit,
            p.description,
            p.image,
            c.current_stock,
            c.reorder_level
        FROM product p
        LEFT JOIN inventory_current c
            ON p.product_id = c.product_id
        ORDER BY p.product_id ASC
    """)

    products = cursor.fetchall()

    for p in products:
        stock = p["current_stock"] or 0
        reorder = p["reorder_level"] or 0

        if stock <= reorder:
            p["stock_status"] = "Low"
        elif stock <= reorder * 2:
            p["stock_status"] = "Moderate"
        else:
            p["stock_status"] = "High"

    cursor.close()
    conn.close()

    return jsonify({
        "success": True,
        "data": products
    })


# ---------------------------------------------------
# GET SINGLE PRODUCT
# ---------------------------------------------------
@product_bp.route("/<pid>", methods=["GET"])
def get_product(pid):
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            p.product_id,
            p.product_name,
            p.unit,
            p.price_per_unit,
            p.description,
            p.image,
            c.current_stock,
            c.reorder_level
        FROM product p
        LEFT JOIN inventory_current c
            ON p.product_id = c.product_id
        WHERE p.product_id = %s
    """, (pid,))

    product = cursor.fetchone()

    if not product:
        cursor.close()
        conn.close()
        return jsonify({
            "success": False,
            "message": "Product not found"
        }), 404

    # Properly indented inside the function
    stock = product["current_stock"] or 0
    reorder = product["reorder_level"] or 0

    if stock <= reorder:
        product["stock_status"] = "Low"
    elif stock <= reorder * 2:
        product["stock_status"] = "Moderate"
    else:
        product["stock_status"] = "High"

    cursor.close()
    conn.close()

    return jsonify({
        "success": True,
        "data": product
    })


# ---------------------------------------------------
# ADD PRODUCT
# ---------------------------------------------------
@product_bp.route("/", methods=["POST"])
def add_product():
    data = request.json

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO product
        (product_id, product_name, unit, price_per_unit, description, image)
        VALUES (%s, %s, %s, %s, %s, %s)
    """, (
        data["product_id"],
        data["product_name"],
        data["unit"],
        data["price_per_unit"],
        data.get("description"),
        data.get("image")
    ))

    conn.commit()
    cursor.close()
    conn.close()

    return jsonify({
        "success": True,
        "message": "Product added successfully"
    }), 201


# ---------------------------------------------------
# UPDATE PRODUCT
# ---------------------------------------------------
@product_bp.route("/<pid>", methods=["PUT"])
def update_product(pid):
    data = request.json

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        UPDATE product
        SET
            product_name = %s,
            unit = %s,
            price_per_unit = %s,
            description = %s,
            image = %s
        WHERE product_id = %s
    """, (
        data["product_name"],
        data["unit"],
        data["price_per_unit"],
        data.get("description"),
        data.get("image"),
        pid
    ))

    conn.commit()
    cursor.close()
    conn.close()

    return jsonify({
        "success": True,
        "message": "Product updated successfully"
    })


# ---------------------------------------------------
# DELETE PRODUCT
# ---------------------------------------------------
@product_bp.route("/<pid>", methods=["DELETE"])
def delete_product(pid):
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute(
        "DELETE FROM product WHERE product_id = %s",
        (pid,)
    )

    conn.commit()
    cursor.close()
    conn.close()

    return jsonify({
        "success": True,
        "message": "Product deleted successfully"
    })