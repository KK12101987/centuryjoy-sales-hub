import os
components_dir = r"e:\Kushal\ai projects\Century Joy Complete Dashboard\src\components"
if os.path.exists(components_dir):
    print("Contents of components directory:")
    for item in os.listdir(components_dir):
        print("  ", item)
else:
    print("components directory not found at:", components_dir)