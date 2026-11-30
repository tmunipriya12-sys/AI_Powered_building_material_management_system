from flask import Blueprint, jsonify, request
from db import get_db_connection


driver_bp = Blueprint(
    "driver",
    __name__,
    url_prefix="/api/drivers"
)


# =========================================================
# GET ALL DRIVERS
# =========================================================

@driver_bp.route("/", methods=["GET"])
def get_drivers():

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                driver_id,
                driver_name,
                phone_number,
                status,
                created_at
            FROM drivers
            ORDER BY driver_id
        """)

        drivers = cursor.fetchall()

        return jsonify({
            "success": True,
            "count": len(drivers),
            "data": drivers
        })

    except Exception as e:

        print("Get drivers error:", e)

        return jsonify({
            "success": False,
            "message": "Unable to fetch drivers",
            "error": str(e)
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# =========================================================
# GET DRIVER BY ID
# =========================================================

@driver_bp.route("/<driver_id>", methods=["GET"])
def get_driver(driver_id):

    connection = None
    cursor = None

    try:

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                driver_id,
                driver_name,
                phone_number,
                status,
                created_at
            FROM drivers
            WHERE driver_id = %s
        """, (driver_id,))

        driver = cursor.fetchone()

        if not driver:

            return jsonify({
                "success": False,
                "message": "Driver not found"
            }), 404

        return jsonify({
            "success": True,
            "data": driver
        })

    except Exception as e:

        print("Get driver error:", e)

        return jsonify({
            "success": False,
            "message": "Unable to fetch driver",
            "error": str(e)
        }), 500

    finally:

        if cursor:
            cursor.close()

        if connection:
            connection.close()


# =========================================================
# ADD DRIVER
# =========================================================

@driver_bp.route("/", methods=["POST"])
def add_driver():
    connection = None
    cursor = None

    try:
        data = request.get_json()

        if not data:
            return jsonify({
                "success": False,
                "message": "No data received"
            }), 400

        driver_id = data.get("driver_id")
        # Handle both possible key names
        driver_name = data.get("driver_name") or data.get("name")
        phone_number = data.get("phone_number") or data.get("phone")
        status = data.get("status", "Active")

        if not driver_id or not driver_name or not phone_number:
            return jsonify({
                "success": False,
                "message": "Driver ID, name and phone number are required"
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO drivers (driver_id, driver_name, phone_number, status, created_at)
            VALUES (%s, %s, %s, %s, NOW())
        """, (
            driver_id,
            driver_name,
            phone_number,
            status
        ))

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Driver added successfully"
        }), 201

    except Exception as e:
        if connection:
            connection.rollback()

        print("Add driver error:", e)

        return jsonify({
            "success": False,
            "message": f"Database error: {str(e)}"
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

# =========================================================
# UPDATE DRIVER
# =========================================================
@driver_bp.route("/<driver_id>", methods=["PUT"])
def update_driver(driver_id):
    connection = None
    cursor = None

    try:
        data = request.get_json()

        if not data:
            return jsonify({
                "success": False,
                "message": "No data received"
            }), 400

        driver_name = data.get("driver_name")
        phone_number = data.get("phone_number")
        status = data.get("status", "Active")

        if not driver_name or not phone_number:
            return jsonify({
                "success": False,
                "message": "Driver name and phone number are required"
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE drivers
            SET
                driver_name = %s,
                phone_number = %s,
                status = %s
            WHERE driver_id = %s
        """, (
            driver_name,
            phone_number,
            status,
            driver_id
        ))

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Driver updated successfully"
        })

    except Exception as e:
        if connection:
            connection.rollback()
        print("Update driver error:", e)
        return jsonify({
            "success": False,
            "message": f"Unable to update driver: {str(e)}"
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()
# =========================================================
# DELETE DRIVER (PERMANENT REMOVAL)
# =========================================================

@driver_bp.route("/<driver_id>", methods=["DELETE"])
def delete_driver(driver_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("DELETE FROM drivers WHERE driver_id = %s", (driver_id,))

        if cursor.rowcount == 0:
            return jsonify({
                "success": False,
                "message": "Driver not found"
            }), 404

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Driver deleted successfully from database"
        })

    except Exception as e:
        if connection:
            connection.rollback()
        print("Delete driver error:", e)
        return jsonify({
            "success": False,
            "message": "Unable to delete driver",
            "error": str(e)
        }), 500

    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()