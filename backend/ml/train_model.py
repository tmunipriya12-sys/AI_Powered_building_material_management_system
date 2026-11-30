import os
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import r2_score
from sklearn.model_selection import train_test_split
from sklearn.multioutput import MultiOutputRegressor
from sklearn.preprocessing import LabelEncoder

# ======================================================
# 1. LOAD DATA FROM CSV
# ======================================================

current_dir = os.path.dirname(os.path.abspath(__file__))
csv_path = os.path.join(current_dir, "construction_dataset_cleaned.csv")

df = pd.read_csv(csv_path)
print(f"Loaded {len(df)} rows from CSV.")

# Remove ID and accidental header rows
if "estimation_id" in df.columns:
    df = df[df["estimation_id"] != "estimation_id"]
    df.drop(columns=["estimation_id"], inplace=True)

feature_cols = [
    "length_ft",
    "width_ft",
    "no_of_floors",
    "slab_inch",
    "buildup_area",
]

# Physical materials only (NO estimated_cost)
target_cols = [
    "internal_wall_bricks_4inch",
    "external_wall_bricks_8inch",
    "bricks_6inch",
    "cement_bags",
    "steel_tonnes",
    "m_sand_tonnes",
    "p_sand_tonnes",
    "jelly_20mm_tonnes",
    "jelly_40mm_tonnes",
]

for col in feature_cols + target_cols:
    if col in df.columns:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0.0)

# ======================================================
# 2. ENCODING
# ======================================================

encoder = LabelEncoder()
df["construction_type"] = encoder.fit_transform(
    df["construction_type"].astype(str)
)

X = df[["construction_type"] + feature_cols]
y = df[target_cols]

# ======================================================
# 3. TRAIN & EVALUATE
# ======================================================

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42
)

model = MultiOutputRegressor(
    RandomForestRegressor(n_estimators=150, random_state=42, n_jobs=-1)
)
model.fit(X_train, y_train)

preds = model.predict(X_test)
accuracy = r2_score(y_test, preds, multioutput="uniform_average")
print("Model R2 Score:", round(accuracy * 100, 2), "%")

# ======================================================
# 4. SAVE ARTIFACTS
# ======================================================

joblib.dump(model, os.path.join(current_dir, "material_estimator.pkl"))
joblib.dump(encoder, os.path.join(current_dir, "label_encoder.pkl"))
print("Artifacts saved successfully.")