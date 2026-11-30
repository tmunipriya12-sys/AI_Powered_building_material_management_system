# Sri Nageswara Enterprises — Building Material Supply & AI Cost Estimation Web Application

A full-stack e-commerce and supply chain management web application built for **Sri Nageswara Enterprises**, a construction and building material supplier. The platform streamlines material procurement for customers, automates inventory tracking for administrators, coordinates deliveries for field staff, and integrates a machine learning-powered **AI Material Estimator** to predict construction material quantities and project costs.

---

## Key Features

### Role-Based Access Control

- **Customer Portal:** Browse the product catalog (Cement, TMT Steel, M-Sand, P-Sand, Bricks, Concrete Blocks), use the AI Material Estimator, place orders, interact with the AI Assistant, and track live delivery timelines.
- **Employee (Delivery Staff) Portal:** View assigned dispatches and update real-time delivery checkpoints (_Dispatched_, _In Transit_, _Delivered_).
- **Admin Dashboard:** Manage product listings and unit pricing, monitor stock and reorder alert levels, assign drivers and vehicles to orders, and oversee complete order lifecycles.

### Core System Modules

- **AI Material & Cost Estimator:** Powered by a trained regression model (`RandomForestRegressor` / `MultiOutputRegressor`), predicting required material quantities and estimated costs based on project parameters such as built-up area and number of floors.
- **Automated Inventory Deduction:** When delivery staff mark an order as _Delivered_, the system automatically triggers a background database update to deduct the delivered quantities from current warehouse inventory.
- **Live Delivery Tracking:** End-to-end order checkpoint logging connecting delivery personnel updates directly to the customer's tracking view.
- **Interactive AI Assistant:** Built-in conversational helper to assist visitors and buyers with material selection and platform navigation.

---

## Tech Stack

- **Frontend:** HTML5, CSS3, JavaScript
- **Backend:** Python, Flask (REST routing, Jinja2 templating, session-based authentication)
- **Machine Learning:** scikit-learn, pandas, NumPy, joblib
- **Database:** MySQL / MariaDB (via XAMPP)

---

## System Architecture

The application follows a modular architecture backed by four core data stores:

1. **User Database:** Stores user credentials, profiles, and role permissions (Admin, Customer, Employee).
2. **Product Catalog:** Maintains material specifications, brands, and unit rates.
3. **Orders & Shipments:** Tracks customer orders, driver/vehicle assignments, and delivery status checkpoints.
4. **Current Inventory:** Holds real-time stock balances and low-stock reorder thresholds.
