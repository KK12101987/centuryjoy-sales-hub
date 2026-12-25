import os
src_dir = r"e:\Kushal\ai projects\Century Joy Complete Dashboard\src"
if os.path.exists(src_dir):
    print("Contents of src directory:")
    for item in os.listdir(src_dir):
        print("  ", item)
else:
    print("src directory not found at:", src_dir)