import os
helpers_dir = r"e:\Kushal\ai projects\Century Joy Complete Dashboard\src\utils"
if os.path.exists(helpers_dir):
    print("Contents of utils directory:")
    for item in os.listdir(helpers_dir):
        print("  ", item)
else:
    print("utils directory not found at:", helpers_dir)