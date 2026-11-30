from flask import Blueprint, jsonify, request
from db import get_db_connection

review_bp = Blueprint(
    "review",
    __name__,
    url_prefix="/api/reviews"
)

# =====================================================
# GET ALL REVIEWS
# =====================================================
@review_bp.route("", methods=["GET"])
@review_bp.route("/", methods=["GET"])
def get_reviews():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                r.review_id,
                IFNULL(c.customer_name, 'Verified Customer') AS customer_name,
                IFNULL(p.product_name, 'Construction Material') AS product_name,
                r.rating,
                r.review_text,
                DATE_FORMAT(r.review_date, '%d %b %Y') AS formatted_date,
                DATE_FORMAT(r.review_date, '%Y-%m-%d') AS review_date
            FROM reviews r
            LEFT JOIN customers c ON r.customer_id = c.customer_id
            LEFT JOIN product p ON r.product_id = p.product_id
            ORDER BY r.review_date DESC, r.review_id DESC
        """)
        data = cursor.fetchall() or []

        return jsonify({
            "success": True,
            "data": data
        }), 200

    except Exception as e:
        print("Fetch Reviews Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


# =====================================================
# CUSTOMER SUBMITS REVIEW
# =====================================================
@review_bp.route("", methods=["POST"])
@review_bp.route("/", methods=["POST"])
def create_review():
    data = request.json or {}
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        # Generate next review_id safely (e.g. REV001, REV002)
        cursor.execute("SELECT review_id FROM reviews ORDER BY review_id DESC LIMIT 1")
        last = cursor.fetchone()

        if last and last.get("review_id"):
            digits = "".join(filter(str.isdigit, str(last["review_id"])))
            num = int(digits) if digits else 0
            review_id = f"REV{num + 1:03d}"
        else:
            review_id = "REV001"

        cursor.execute("""
            INSERT INTO reviews
            (review_id, customer_id, product_id, rating, review_text, review_date)
            VALUES (%s, %s, %s, %s, %s, CURDATE())
        """, (
            review_id,
            data.get("customer_id"),
            data.get("product_id"),
            int(data.get("rating", 5)),
            data.get("review_text", "").strip()
        ))

        conn.commit()

        return jsonify({
            "success": True,
            "review_id": review_id,
            "message": "Review submitted successfully"
        }), 201

    except Exception as e:
        if conn:
            conn.rollback()
        print("Review Submit Error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


# =====================================================
# GET SINGLE REVIEW
# =====================================================
@review_bp.route("/<rid>", methods=["GET"])
def get_review(rid):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                r.review_id,
                IFNULL(c.customer_name, 'Verified Customer') AS customer_name,
                IFNULL(p.product_name, 'Construction Material') AS product_name,
                r.rating,
                r.review_text,
                DATE_FORMAT(r.review_date, '%Y-%m-%d') AS review_date
            FROM reviews r
            LEFT JOIN customers c ON r.customer_id = c.customer_id
            LEFT JOIN product p ON r.product_id = p.product_id
            WHERE r.review_id = %s
        """, (rid,))

        review = cursor.fetchone()
        if not review:
            return jsonify({"success": False, "message": "Review not found"}), 404

        return jsonify({
            "success": True,
            "data": review
        }), 200

    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


# =====================================================
# DELETE REVIEW (Admin)
# =====================================================
@review_bp.route("/<rid>", methods=["DELETE"])
def delete_review(rid):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("DELETE FROM reviews WHERE review_id = %s", (rid,))
        conn.commit()

        return jsonify({
            "success": True,
            "message": "Review deleted successfully"
        }), 200

    except Exception as e:
        if conn:
            conn.rollback()
        return jsonify({"success": False, "message": str(e)}), 500

    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()