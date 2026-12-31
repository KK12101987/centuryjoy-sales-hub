#!/usr/bin/env python3
import openpyxl
import pandas as pd
import os

# Change to downloads directory
os.chdir('C:/Users/User/Downloads')

# Read the Excel file
wb = openpyxl.load_workbook('L2 Approved Data.xlsx')
ws = wb.active

# Get all data from column J (10th column, index 9)
amounts = []
for row in ws.iter_rows(min_row=2, max_col=10, min_col=10, values_only=True):
    if row[0] is not None:
        amounts.append(row[0])

print("Column J values (first 50):")
for i, amt in enumerate(amounts[:50], start=2):  # Show first 50 rows
    print(f"Row {i}: {amt}")

print(f"\nTotal rows with values: {len(amounts)}")
print(f"Sum of column J: {sum(amounts) if amounts else 0}")