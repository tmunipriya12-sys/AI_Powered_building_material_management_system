from flask import Blueprint, jsonify, request
from werkzeug.utils import secure_filename
from db import get_db_connection
import os

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")

UPLOAD_FOLDER = os.path.join(os.getcwd(), "images")


# =====================================================
# GET SETTINGS
# =====================================================
@settings_bp.route("", methods=["GET"])
@settings_bp.route("/", methods=["GET"])
def get_settings():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT * FROM company_settings LIMIT 1")
        row = cursor.fetchone()

        if not row:
            return jsonify({"success": False, "message": "No settings found"}), 404

        return jsonify({
            "success": True,
            "company": {
                "company_name": row.get("company_name") or "",
                "admin_name": row.get("admin_name") or "Administrator",
                "address": row.get("address") or "",
                "website": row.get("website") or "",
                "currency": row.get("currency") or "INR",
                "logo": row.get("logo") or "logo.png"
            },
            "contact": {
                "primary_phone": row.get("phone1") or "",
                "secondary_phone": row.get("phone2") or "",
                "support_email": row.get("email") or ""
            }
        }), 200
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


# =====================================================
# UPDATE COMPANY INFORMATION
# =====================================================
@settings_bp.route("/company", methods=["POST"])
def update_company():
    conn = None
    cursor = None
    try:
        data = request.form
        logo_name = None

        if "logo" in request.files:
            file = request.files["logo"]
            if file.filename != "":
                logo_name = secure_filename(file.filename)
                os.makedirs(UPLOAD_FOLDER, exist_ok=True)
                file.save(os.path.join(UPLOAD_FOLDER, logo_name))

        conn = get_db_connection()
        cursor = conn.cursor()

        if logo_name:
            cursor.execute("""
                UPDATE company_settings
                SET company_name = %s,
                    admin_name = %s,
                    address = %s,
                    website = %s,
                    currency = %s,
                    logo = %s
                WHERE id = 1
            """, (
                data.get("company_name"),
                data.get("admin_name"),
                data.get("address"),
                data.get("website"),
                data.get("currency"),
                logo_name
            ))
        else:
            cursor.execute("""
                UPDATE company_settings
                SET company_name = %s,
                    admin_name = %s,
                    address = %s,
                    website = %s,
                    currency = %s
                WHERE id = 1
            """, (
                data.get("company_name"),
                data.get("admin_name"),
                data.get("address"),
                data.get("website"),
                data.get("currency")
            ))

        conn.commit()
        return jsonify({"success": True, "message": "Company information updated successfully"}), 200

    except Exception as e:
        if conn: conn.rollback()
        print("Update company error:", e)
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


# =====================================================
# UPDATE CONTACT DETAILS (SAVES phone1, phone2, email)
# =====================================================
@settings_bp.route("/contact", methods=["PUT"])
def update_contact():
    data = request.get_json() or {}
    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        primary_phone = data.get("primary_phone")
        secondary_phone = data.get("secondary_phone")
        support_email = data.get("support_email")

        cursor.execute("""
            UPDATE company_settings
            SET phone1 = %s,
                phone2 = %s,
                email = %s
            WHERE id = 1
        """, (primary_phone, secondary_phone, support_email))

        conn.commit()
        return jsonify({
            "success": True,
            "message": "Contact details updated successfully"
        }), 200

    except Exception as e:
        if conn: conn.rollback()
        print("Update contact error:", e)
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()


# =====================================================
# CHANGE ADMIN PASSWORD
# =====================================================
@settings_bp.route("/password", methods=["PUT"])
def change_password():
    data = request.get_json() or {}
    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT password FROM admins LIMIT 1")
        admin = cursor.fetchone()

        if not admin or admin["password"] != data.get("current_password"):
            return jsonify({"success": False, "message": "Current password incorrect"}), 400

        cursor.execute("UPDATE admins SET password = %s", (data.get("new_password"),))
        conn.commit()

        return jsonify({"success": True, "message": "Admin password changed successfully"}), 200

    except Exception as e:
        if conn: conn.rollback()
        print("Password update error:", e)
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if cursor: cursor.close()
        if conn: conn.close()