import os
upload_dir = r"C:\Users\User\.gemini\antigravity\brain\35c48f7c-c4ee-4561-ad62-4bca0aacd4d7\.user_uploaded"
if os.path.exists(upload_dir):
    print("Contents of .user_uploaded directory:")
    for item in os.listdir(upload_dir):
        size = os.path.getsize(os.path.join(upload_dir, item))
        print(f"  {item} ({size} bytes)")
else:
    print(".user_uploaded directory not found at:", upload_dir)
    # Check if it's elsewhere
    alt_dir = r"e:\Kushal\ai projects\Century Joy Complete Dashboard\.user_uploaded"
    if os.path.exists(alt_dir):
        print("Found at alternative path:", alt_dir)
        for item in os.listdir(alt_dir):
            size = os.path.getsize(os.path.join(alt_dir, item))
            print(f"  {item} ({size} bytes)")