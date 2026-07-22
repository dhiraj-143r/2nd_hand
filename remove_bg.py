from PIL import Image

def remove_background(input_path, output_png, output_ico):
    img = Image.open(input_path).convert("RGBA")
    data = img.getdata()
    
    new_data = []
    for item in data:
        # Check if pixel is light (background)
        # The background is textured, so it's not pure white.
        # But the logo is dark green/black.
        # We can use a threshold. Bright pixels -> transparent.
        if item[0] > 180 and item[1] > 180 and item[2] > 180:
            new_data.append((255, 255, 255, 0)) # Transparent
        else:
            new_data.append(item)
            
    img.putdata(new_data)
    
    # Save as PNG
    img.save(output_png, "PNG")
    
    # Save as ICO (requires resizing if it's too large, but 1024x1024 is fine for Pillow to auto-resize usually, or we explicitly resize to standard sizes)
    icon_sizes = [(16, 16), (32, 32), (48, 48), (64, 64)]
    img.save(output_ico, format='ICO', sizes=icon_sizes)
    print("Background removed and files saved.")

if __name__ == "__main__":
    remove_background(
        "/Users/dhirajrathod/.gemini/antigravity-ide/brain/74989891-c186-40a5-bdf1-7e333e17393c/media__1784481759812.png", 
        "public/icon.png", 
        "public/favicon.ico"
    )
