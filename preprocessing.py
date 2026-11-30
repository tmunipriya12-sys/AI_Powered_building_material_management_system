import pandas as pd
import os

# ==========================================
# Create Output Folder
# ==========================================

output_folder = "preprocessed_datasets"

if not os.path.exists(output_folder):
    os.makedirs(output_folder)

# ==========================================
# 1. CONSTRUCTION ESTIMATION DATASET
# ==========================================

construction = pd.read_excel("datasets/construction_estimation.xlsx")

construction.columns = construction.columns.str.lower().str.strip()

construction = construction.drop_duplicates()

construction = construction.fillna(0)

construction.to_excel(
    os.path.join(output_folder,
                 "construction_estimation_clean.xlsx"),
    index=False
)

print("\nConstruction Dataset Missing Values")
print(construction.isnull().sum())


# ==========================================
# 2. CUSTOMER DATASET
# ==========================================

customer = pd.read_excel("datasets/customer_dataset.xlsx")

customer.columns = customer.columns.str.lower().str.strip()

# Remove duplicate rows
customer = customer.drop_duplicates()

# Remove duplicate customer IDs
customer = customer.drop_duplicates(subset=["customer_id"], keep="first")

# Remove duplicate phone numbers
customer = customer.drop_duplicates(subset=["phone_number"], keep="first")

# --------------------------
# Customer Name
# --------------------------

customer["customer_name"] = customer["customer_name"].fillna("Unknown Customer")
customer["customer_name"] = customer["customer_name"].astype(str).str.strip()

# Replace blank names
customer.loc[
    customer["customer_name"] == "",
    "customer_name"
] = "Unknown Customer"

# --------------------------
# Gender
# --------------------------

customer["gender"] = (
    customer["gender"]
    .astype(str)
    .str.strip()
    .str.upper()
)

customer["gender"] = customer["gender"].replace({
    "M": "Male",
    "MALE": "Male",
    "F": "Female",
    "FEMALE": "Female"
})

customer["gender"] = customer["gender"].fillna("Unknown")

# --------------------------
# Age
# --------------------------

customer["age"] = customer["age"].fillna(customer["age"].median())

# --------------------------
# City
# --------------------------

customer["city"] = (
    customer["city"]
    .fillna("Unknown")
    .astype(str)
    .str.strip()
    .str.title()
)

# --------------------------
# Phone Number
# --------------------------

customer["phone_number"] = (
    customer["phone_number"]
    .astype(str)
    .str.replace("+91", "", regex=False)
    .str.replace(" ", "", regex=False)
    .str.replace("-", "", regex=False)
)

# Keep only digits
customer["phone_number"] = customer["phone_number"].str.replace(r"\D", "", regex=True)

# Keep last 10 digits
customer["phone_number"] = customer["phone_number"].str[-10:]

# Replace invalid phone numbers
customer.loc[
    customer["phone_number"].str.len() != 10,
    "phone_number"
] = "0000000000"

customer.to_excel(
    os.path.join(output_folder,
                 "customer_dataset_clean.xlsx"),
    index=False
)

print("\nCustomer Dataset Missing Values")
print(customer.isnull().sum())


# ==========================================
# 3. SALES DATASET
# ==========================================

sales = pd.read_excel("datasets/sales_dataset.xlsx")

sales.columns = sales.columns.str.lower().str.strip()

sales = sales.drop_duplicates()

sales["sales_date"] = pd.to_datetime(
    sales["sales_date"],
    errors="coerce"
)

sales["quantity"] = sales["quantity"].fillna(0)

sales["unit_price"] = sales["unit_price"].fillna(0)

sales["total_amount"] = sales["total_amount"].fillna(0)

sales["unit"] = sales["unit"].fillna("Unknown")

sales = sales.fillna("Unknown")

sales.to_excel(
    os.path.join(output_folder,
                 "sales_dataset_clean.xlsx"),
    index=False
)

print("\nSales Dataset Missing Values")
print(sales.isnull().sum())


# ==========================================
# 4. PRODUCT DATASET
# ==========================================

product = pd.read_excel("datasets/product_dataset.xlsx")

product.columns = product.columns.str.lower().str.strip()

product = product.drop_duplicates()

product["product_name"] = product["product_name"].fillna("Unknown")

product["unit"] = (
    product["unit"]
    .fillna("Unknown")
    .astype(str)
    .str.strip()
    .str.capitalize()
)

product["price_per_unit"] = product["price_per_unit"].fillna(0)

product["description"] = product["description"].fillna("No Description")

product.to_excel(
    os.path.join(output_folder,
                 "product_dataset_clean.xlsx"),
    index=False
)

print("\nProduct Dataset Missing Values")
print(product.isnull().sum())

print("\n===================================")
print("All datasets preprocessed successfully!")
print("Clean datasets saved in:")
print(output_folder)
print("===================================")