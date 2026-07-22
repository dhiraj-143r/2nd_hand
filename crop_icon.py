from PIL import Image

def crop_to_content(input_path, output_png, output_ico):
    img = Image.open(input_path).convert("RGBA")
    
    # Get bounding box of non-transparent pixels
    bbox = img.getbbox()
    
    if bbox:
        img = img.crop(bbox)
        
    img.save(output_png, "PNG")
    
    icon_sizes = [(16, 16), (32, 32), (48, 48), (64, 64)]
    img.save(output_ico, format='ICO', sizes=icon_sizes)
    print("Cropped and saved.")

if __name__ == "__main__":
    crop_to_content("public/icon.png", "public/icon.png", "public/favicon.ico")
