from PIL import Image, ImageDraw

def process_image(input_path, output_png, output_ico):
    img = Image.open(input_path).convert("RGBA")
    
    width, height = img.size
    
    def flood_fill_transparent(image, x, y, threshold=50):
        target_color = image.getpixel((x, y))
        if target_color[3] == 0:
            return
            
        pixels = image.load()
        stack = [(x, y)]
        
        while stack:
            cx, cy = stack.pop()
            
            if cx < 0 or cx >= width or cy < 0 or cy >= height:
                continue
                
            current = pixels[cx, cy]
            if current[3] == 0:
                continue
                
            if abs(current[0] - target_color[0]) < threshold and \
               abs(current[1] - target_color[1]) < threshold and \
               abs(current[2] - target_color[2]) < threshold:
               
               pixels[cx, cy] = (0, 0, 0, 0)
               stack.extend([(cx+1, cy), (cx-1, cy), (cx, cy+1), (cx, cy-1)])
               
    flood_fill_transparent(img, 0, 0, threshold=40)
    flood_fill_transparent(img, width-1, 0, threshold=40)
    flood_fill_transparent(img, 0, height-1, threshold=40)
    flood_fill_transparent(img, width-1, height-1, threshold=40)
    
    img.save(output_png, "PNG")
    
    icon_sizes = [(16, 16), (32, 32), (48, 48), (64, 64)]
    img.save(output_ico, format='ICO', sizes=icon_sizes)
    print("Files saved.")

if __name__ == "__main__":
    process_image(
        "/Users/dhirajrathod/.gemini/antigravity-ide/brain/74989891-c186-40a5-bdf1-7e333e17393c/media__1784487288869.png", 
        "public/icon.png", 
        "public/favicon.ico"
    )
