import os
import joblib
import numpy as np
import pymysql
from flask import Blueprint, jsonify, request

estimator_bp = Blueprint("estimator_bp", __name__)

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MODEL_PATH = os.path.join(BASE_DIR, "ml", "material_estimator.pkl")
ENCODER_PATH = os.path.join(BASE_DIR, "ml", "label_encoder.pkl")

model = joblib.load(MODEL_PATH)
encoder = joblib.load(ENCODER_PATH)


def get_product_rates():
  """Fetch live unit prices from MySQL products table."""
  rates = {
      "cement": 380.0,
      "steel": 62000.0,
      "m_sand": 1400.0,
      "p_sand": 1600.0,
      "jelly_20mm": 1100.0,
      "jelly_40mm": 950.0,
      "bricks_4inch": 9.0,
      "bricks_8inch": 18.0,
      "bricks_6inch": 32.0,
  }
  try:
    conn = pymysql.connect(
        host="localhost",
        user="root",
        password="",
        database="sne_project",
        cursorclass=pymysql.cursors.DictCursor,
    )
    with conn.cursor() as cur:
      cur.execute("SELECT product_name, price_per_unit FROM products")
      rows = cur.fetchall()
      for r in rows:
        name = r["product_name"].lower()
        price = float(r["price_per_unit"])
        if "cement" in name:
          rates["cement"] = price
        elif "steel" in name or "tmt" in name:
          rates["steel"] = price
        elif "m sand" in name:
          rates["m_sand"] = price
        elif "p sand" in name:
          rates["p_sand"] = price
        elif "20mm" in name:
          rates["jelly_20mm"] = price
        elif "40mm" in name:
          rates["jelly_40mm"] = price
        elif "brick" in name or "block" in name:
          rates["bricks_4inch"] = price
    conn.close()
  except Exception:
    pass  # Fallback to defaults if DB read fails
  return rates


@estimator_bp.route("/api/estimate", methods=["POST"])
def estimate_materials():
  try:
    data = request.get_json() or {}

    c_type = data.get("construction_type", "Residential")
    length = float(data.get("length_ft", 0))
    width = float(data.get("width_ft", 0))
    floors = float(data.get("no_of_floors", 1))
    slab = float(data.get("slab_inch", 5.0))
    buildup_area = length * width * floors

    encoded_type = (
        int(encoder.transform([c_type])[0])
        if c_type in encoder.classes_
        else 0
    )
    features = np.array(
        [[encoded_type, length, width, floors, slab, buildup_area]]
    )

    preds = model.predict(features)[0]

    # Predicted quantities
    b4 = round(float(preds[0]))
    b8 = round(float(preds[1]))
    b6 = round(float(preds[2]))
    cement = round(float(preds[3]))
    steel = round(float(preds[4]), 2)
    m_sand = round(float(preds[5]), 2)
    p_sand = round(float(preds[6]), 2)
    jelly20 = round(float(preds[7]), 2)
    jelly40 = round(float(preds[8]), 2)

    # Calculate real cost using actual database rates
    rates = get_product_rates()
    total_cost = (
        (cement * rates["cement"])
        + (steel * rates["steel"])
        + (m_sand * rates["m_sand"])
        + (p_sand * rates["p_sand"])
        + (jelly20 * rates["jelly_20mm"])
        + (jelly40 * rates["jelly_40mm"])
        + (b4 * rates["bricks_4inch"])
        + (b8 * rates["bricks_8inch"])
        + (b6 * rates["bricks_6inch"])
    )

    return (
        jsonify({
            "success": True,
            "data": {
                "quantities": {
                    "cement_bags": cement,
                    "steel_tonnes": steel,
                    "m_sand_tonnes": m_sand,
                    "p_sand_tonnes": p_sand,
                    "jelly_20mm_tonnes": jelly20,
                    "jelly_40mm_tonnes": jelly40,
                    "bricks_4inch": b4,
                    "bricks_8inch": b8,
                    "bricks_6inch": b6,
                },
                "estimated_cost": round(total_cost, 2),
            },
        }),
        200,
    )
  except Exception as e:
    return jsonify({"success": False, "message": str(e)}), 400
  