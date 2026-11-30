from flask import Flask, jsonify
from flask_cors import CORS

from routes.auth_routes import auth_bp
from routes.dashboard_routes import dashboard_bp
from routes.customer_routes import customer_bp
from routes.employee_routes import employee_bp
from routes.driver_routes import driver_bp
from routes.product_routes import product_bp
from routes.inventory_routes import inventory_bp
from routes.order_routes import order_bp
from routes.delivery_routes import delivery_bp
from routes.review_routes import review_bp
from routes.settings_routes import settings_bp
from routes.employee_dashboard_routes import employee_dashboard_bp
from routes.employee_task_routes import employee_task_bp
from routes.employee_profile_routes import employee_profile_bp
from routes.customer_dashboard_routes import customer_dashboard_bp
from routes.estimator_routes import estimator_bp

app = Flask(__name__)

CORS(app)


# =====================================================
# REGISTER BLUEPRINTS
# =====================================================
app.register_blueprint(auth_bp)
app.register_blueprint(dashboard_bp)
app.register_blueprint(customer_bp)
app.register_blueprint(employee_bp)
app.register_blueprint(driver_bp)
app.register_blueprint(product_bp)
app.register_blueprint(inventory_bp)
app.register_blueprint(order_bp)
app.register_blueprint(delivery_bp)
app.register_blueprint(review_bp)
app.register_blueprint(settings_bp)
app.register_blueprint(employee_dashboard_bp)
app.register_blueprint(employee_task_bp)
app.register_blueprint(employee_profile_bp)
app.register_blueprint(customer_dashboard_bp)
app.register_blueprint(estimator_bp)

# =====================================================
# HOME / SERVER TEST
# =====================================================

@app.route("/")
def home():

    return jsonify({
        "success": True,
        "message": "SNE Backend is running"
    })


# =====================================================
# START SERVER
# =====================================================

if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5001,
        debug=True
    )