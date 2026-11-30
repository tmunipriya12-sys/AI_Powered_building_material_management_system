import numpy as np
import pandas as pd
import pymysql

# 1. Fetch current data from MySQL
connection = pymysql.connect(
    host="localhost",
    user="root",
    password="",
    database="sne_project"
)

query = "SELECT * FROM construction_estimation"
df = pd.read_sql(query, connection)
connection.close()

# 2. Filter out accidental header rows
if "estimation_id" in df.columns:
    df = df[df["estimation_id"] != "estimation_id"]

# Clean types
for col in ["length_ft", "width_ft", "no_of_floors", "slab_inch"]:
    df[col] = pd.to_numeric(df[col], errors="coerce")

df = df.dropna(subset=["length_ft", "width_ft", "no_of_floors"])
df["buildup_area"] = df["length_ft"] * df["width_ft"] * df["no_of_floors"]

np.random.seed(42)
records = []

# 3. Generate realistic engineering quantities per construction type
for _, row in df.iterrows():
    ctype = str(row["construction_type"]).strip()
    area = float(row["buildup_area"])
    slab = float(row.get("slab_inch", 5.0) or 5.0)
    floors = int(row["no_of_floors"])

    slab_factor = 1.0 + (slab - 5.0) * 0.05
    height_factor = 1.0 + (floors - 1) * 0.02

    if ctype == "Apartment":
        cement_rate = np.random.uniform(0.55, 0.63) * slab_factor * height_factor
        steel_rate = np.random.uniform(0.0055, 0.0068) * slab_factor * height_factor
        int_b_rate = np.random.uniform(4.5, 5.5)
        ext_b_rate = np.random.uniform(6.5, 7.8)
        b6_rate = np.random.choice([0.0, np.random.uniform(1.0, 2.5)], p=[0.7, 0.3])
    elif ctype == "Commercial":
        cement_rate = np.random.uniform(0.52, 0.60) * slab_factor * height_factor
        steel_rate = np.random.uniform(0.0058, 0.0070) * slab_factor * height_factor
        int_b_rate = np.random.uniform(1.0, 2.2)
        ext_b_rate = np.random.uniform(4.0, 5.5)
        b6_rate = 0.0
    elif ctype == "Office":
        cement_rate = np.random.uniform(0.46, 0.53) * slab_factor * height_factor
        steel_rate = np.random.uniform(0.0046, 0.0056) * slab_factor * height_factor
        int_b_rate = np.random.uniform(1.5, 2.8)
        ext_b_rate = np.random.uniform(4.5, 6.0)
        b6_rate = 0.0
    elif ctype == "Villa":
        cement_rate = np.random.uniform(0.42, 0.48) * slab_factor
        steel_rate = np.random.uniform(0.0039, 0.0046) * slab_factor
        int_b_rate = np.random.uniform(4.8, 6.0)
        ext_b_rate = np.random.uniform(7.0, 8.5)
        b6_rate = 0.0
    else:  # Residential
        cement_rate = np.random.uniform(0.40, 0.45) * slab_factor
        steel_rate = np.random.uniform(0.0035, 0.0042) * slab_factor
        int_b_rate = np.random.uniform(4.8, 5.8)
        ext_b_rate = np.random.uniform(7.0, 8.2)
        b6_rate = 0.0

    cement = round(area * cement_rate)
    steel = round(area * steel_rate, 2)
    m_sand = round(area * (cement_rate * 0.055), 2)
    p_sand = round(area * (cement_rate * 0.040), 2)
    jelly_20 = round(area * (cement_rate * 0.065), 2)
    jelly_40 = round(area * (cement_rate * 0.018), 2)
    int_bricks = round(area * int_b_rate)
    ext_bricks = round(area * ext_b_rate)
    b6 = round(area * b6_rate)

    records.append({
        "estimation_id": row.get("estimation_id", f"EST{len(records)+1:04d}"),
        "construction_type": ctype,
        "length_ft": row["length_ft"],
        "width_ft": row["width_ft"],
        "no_of_floors": row["no_of_floors"],
        "slab_inch": slab,
        "buildup_area": area,
        "internal_wall_bricks_4inch": int_bricks,
        "external_wall_bricks_8inch": ext_bricks,
        "bricks_6inch": b6,
        "cement_bags": cement,
        "steel_tonnes": steel,
        "m_sand_tonnes": m_sand,
        "p_sand_tonnes": p_sand,
        "jelly_20mm_tonnes": jelly_20,
        "jelly_40mm_tonnes": jelly_40
    })

# 4. Save to CSV directly in your backend folder
cleaned_df = pd.DataFrame(records)
cleaned_df.to_csv("ml/construction_dataset_cleaned.csv", index=False)
print(f"Success! Generated {len(cleaned_df)} rows and saved to ml/construction_dataset_cleaned.csv")