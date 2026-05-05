import pandas as pd
import sqlite3

# File paths (already uploaded)
credit_file = 'C:\\Users\\DELL\\OneDrive\\Desktop\\VISTA 333\\backend\\credit_card_transaction_history.csv'
debit_file = 'C:\\Users\\DELL\\OneDrive\\Desktop\\VISTA 333\\backend\\debit_card_transaction_history.csv'

# Load CSVs into DataFrames
credit_df = pd.read_csv(credit_file)
debit_df = pd.read_csv(debit_file)

# Connect to SQLite (creates db if not exists)
conn = sqlite3.connect('transactions.db')
cursor = conn.cursor()

# Save credit card data
credit_df.to_sql('credit_transactions', conn, if_exists='replace', index=False)

# Save debit card data
debit_df.to_sql('debit_transactions', conn, if_exists='replace', index=False)

# Optional: Show confirmation and close connection
print("Data saved successfully to 'transactions.db'")
conn.close()
